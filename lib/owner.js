// Owner panel: secret login (from config.js), portfolio uploads, order controls.
import crypto from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, unlink, stat } from 'node:fs/promises';
import path from 'node:path';
import { env } from './config.js';
import { load, save } from './db.js';
import { FLOW, minStep } from './shop.js';
import { uploadsDir } from './uploads.js';
import { getMember, teamList, publicMember } from './team.js';
export { uploadsDir };

const COOKIE = 'cc_owner';
const DAYS = 7;
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));   // constant-time compare


// ---- login ----
export async function ownerLogin(body) {
  const email = String(body.email || '').trim().toLowerCase(), pw = String(body.password || '');
  const wantEmail = env('OWNER_EMAIL').trim().toLowerCase(), wantPw = env('OWNER_PASSWORD');
  if (!wantEmail || !wantPw) return { error: 'Owner login is not set up in config.js.' };
  const ok = same(email, wantEmail) & same(pw, wantPw);            // both always checked
  if (!ok) return { error: 'Wrong owner email or password.' };
  const db = await load();
  db.ownerSessions ||= {};
  for (const [k, v] of Object.entries(db.ownerSessions)) if (v.exp < Date.now()) delete db.ownerSessions[k];
  const token = crypto.randomBytes(32).toString('base64url');
  db.ownerSessions[sha(token).toString('hex')] = { exp: Date.now() + DAYS * 864e5 };
  await save();
  return { token };
}
export async function isOwner(req) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const db = await load();
  const s = db.ownerSessions?.[sha(decodeURIComponent(m[1])).toString('hex')];
  return !!s && s.exp > Date.now();
}
export async function ownerLogout(req) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return;
  const db = await load();
  if (db.ownerSessions) { delete db.ownerSessions[sha(decodeURIComponent(m[1])).toString('hex')]; await save(); }
}
export const ownerCookie = (token, secure) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? DAYS * 86400 : 0}${secure ? '; Secure' : ''}`;

// ---- portfolio ----
const TYPES = {
  'image/jpeg': ['image', '.jpg'], 'image/png': ['image', '.png'], 'image/webp': ['image', '.webp'], 'image/gif': ['image', '.gif'],
  'video/mp4': ['video', '.mp4'], 'video/webm': ['video', '.webm'], 'video/quicktime': ['video', '.mov'],
};
export const MAX_UPLOAD = 300 * 1024 * 1024; // 300 MB
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
export const publicItem = i => ({ id: i.id, member: i.member, title: i.title, tag: i.tag, desc: i.desc, kind: i.kind, featured: !!i.featured, url: `/uploads/${i.file}`, createdAt: i.createdAt });

export async function listPortfolio(member) {
  const db = await load();
  return (db.portfolio || []).filter(i => i.member === member).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.createdAt - a.createdAt).map(publicItem);
}

// Everyone's work in one list, newest first. This is what the home page, Work page, Services and Team cards show.
export async function allWork() {
  const db = await load(), team = new Map((await teamList()).map(m => [m.slug, m]));
  const list = (db.portfolio || []).filter(i => team.has(i.member)).sort((a, b) => b.createdAt - a.createdAt);
  return list.map(i => { const m = publicMember(team.get(i.member)); return { ...publicItem(i), by: { slug: m.slug, n: m.n, img: m.img } }; });
}

// Streams the file straight to disk (no huge memory use), then saves the item.
export async function addPortfolio(req) {
  const h = k => { try { return decodeURIComponent(String(req.headers[k] || '')); } catch { return ''; } };
  const member = h('x-member').toLowerCase();
  const title = clean(h('x-title'), 80), tag = clean(h('x-tag'), 30), desc = clean(h('x-desc'), 400);
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  const size = Number(req.headers['content-length'] || 0);
  if (!(await getMember(member))) return { status: 400, error: 'Pick a team member.' };
  if (!title) return { status: 400, error: 'Give it a title.' };
  if (!TYPES[type]) return { status: 415, error: 'Use a JPG, PNG, WebP, GIF, MP4, WebM or MOV file.' };
  if (!size) return { status: 411, error: 'Empty file.' };
  if (size > MAX_UPLOAD) return { status: 413, error: 'That file is over 300 MB.' };

  const [kind, ext] = TYPES[type];
  const id = crypto.randomUUID(), file = id + ext, dir = uploadsDir(), dest = path.join(dir, file);
  await mkdir(dir, { recursive: true });
  await new Promise((resolve, reject) => {
    let got = 0;
    const out = createWriteStream(dest, { flags: 'wx' });
    req.on('data', c => { got += c.length; if (got > MAX_UPLOAD) { req.destroy(); out.destroy(); reject(Object.assign(new Error('too big'), { code: 413 })); } });
    req.on('error', reject); out.on('error', reject); out.on('finish', resolve);
    req.pipe(out);
  }).catch(async e => { await unlink(dest).catch(() => {}); throw e; });
  if ((await stat(dest)).size === 0) { await unlink(dest).catch(() => {}); return { status: 400, error: 'Upload failed — try again.' }; }

  const db = await load();
  db.portfolio ||= [];
  const item = { id, member, title, tag, desc, kind, file, mime: type, createdAt: Date.now() };
  db.portfolio.push(item);
  try { await save(); } catch (e) {               // couldn't be saved: undo it and say so
    db.portfolio.splice(db.portfolio.indexOf(item), 1); await unlink(dest).catch(() => {});
    console.error(e); return { status: 500, error: 'The server could not save this. Check that the data folder can be written to and the disk is not full.' };
  }
  return { status: 200, item: publicItem(item) };
}

export async function editPortfolio(id, body) {
  const db = await load();
  const it = (db.portfolio || []).find(x => x.id === id);
  if (!it) return { status: 404, error: 'Not found.' };
  if (body.title !== undefined) { const t = clean(body.title, 80); if (!t) return { status: 400, error: 'Give it a title.' }; it.title = t; }
  if (body.tag !== undefined) it.tag = clean(body.tag, 30);
  if (body.desc !== undefined) it.desc = clean(body.desc, 400);
  if (body.featured !== undefined) it.featured = !!body.featured;
  await save();
  return { status: 200, item: publicItem(it) };
}
export async function itemOwner(id) { const db = await load(); return (db.portfolio || []).find(x => x.id === id)?.member || null; }

export async function deletePortfolio(id) {
  const db = await load();
  const i = (db.portfolio || []).findIndex(x => x.id === id);
  if (i < 0) return false;
  const [item] = db.portfolio.splice(i, 1); await save();
  await unlink(path.join(uploadsDir(), item.file)).catch(() => {});
  return true;
}

// ---- orders (same steps as the Discord buttons) ----
export async function moveOrder(id, dir) {
  const db = await load();
  const o = db.orders.find(x => x.id === id);
  if (!o) return null;
  const i = FLOW.indexOf(o.status), j = i + (dir === 'go' ? 1 : -1);
  if (i < 0 || j < minStep(o) || j >= FLOW.length) return o;
  o.status = FLOW[j]; if (o.status !== 'robux') o.paid = true;
  o.history.push({ status: o.status, at: Date.now(), by: 'Owner panel' });
  await save();
  return o;
}
