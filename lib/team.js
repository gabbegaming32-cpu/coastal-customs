// Team members (editable) + the hidden PIN edit mode.
import crypto from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { env } from './config.js';
import config from '../config.js';
import { load, save } from './db.js';
import { uploadsDir } from './uploads.js';

const DEFAULT_TEAM = [
  { slug: 'chilly', n: 'Chilly', r: 'Owner', img: 'chilly.jpg', role: 'Founder & lead creator', sk: ['VFX', 'SFX', 'Modeler', 'Cutscenes', 'Scripting', 'Animator'], bio: '' },
  { slug: 'vanta', n: 'Vanta', r: 'Co-owner', img: 'vanta.jpg', role: 'Creator', sk: ['Modeler', 'Cutscene maker', 'Animator'], bio: '' },
];
const RANKS = ['Owner', 'Co-owner', 'Team'];
const str = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

export async function teamList() {
  const db = await load();
  if (!db.team) { db.team = DEFAULT_TEAM.map((m, i) => ({ ...m, order: i, createdAt: Date.now() })); await save(); }
  return db.team.sort((a, b) => a.order - b.order);
}
export const publicMember = m => ({ slug: m.slug, n: m.n, r: m.r, img: m.img, role: m.role, sk: m.sk, bio: m.bio || '' });
export async function getMember(slug) { return (await teamList()).find(m => m.slug === slug) || null; }

// ---------------- PINs ----------------
// Chilly / Vanta / owner PINs live in config.js. PINs for members added later are stored hashed.
const sha = s => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const hashPin = pin => { const salt = crypto.randomBytes(16); return `${salt.toString('hex')}$${crypto.scryptSync(pin, salt, 32).toString('hex')}`; };
const checkHash = (pin, h) => { const [s, k] = String(h || '').split('$'); if (!s || !k) return false; return crypto.timingSafeEqual(Buffer.from(k, 'hex'), crypto.scryptSync(pin, Buffer.from(s, 'hex'), 32)); };
const newPin = () => { let p; do { p = String(crypto.randomInt(0, 1e6)).padStart(6, '0'); } while (new Set(p).size < 4); return p; };
const configPin = slug => String(env('PIN_' + String(slug).toUpperCase().replace(/[^A-Z0-9]/g, '_')) || (config.PINS || {})[slug] || '');

// Brute-force guard: per IP, plus a global cap so a PIN can't be guessed by spreading tries.
const tries = new Map(); let globalTries = [];
function tooMany(ip) {
  const now = Date.now();
  globalTries = globalTries.filter(t => now - t < 3600e3);
  const mine = (tries.get(ip) || []).filter(t => now - t < 15 * 60e3);
  tries.set(ip, mine);
  if (tries.size > 5000) for (const [k, v] of tries) if (!v.length) tries.delete(k);
  return mine.length >= 5 || globalTries.length >= 60;
}
const fail = ip => { tries.get(ip).push(Date.now()); globalTries.push(Date.now()); };

export async function unlock(pinIn, ip) {
  if (tooMany(ip)) return { status: 429, error: 'Too many wrong PINs. Try again in 15 minutes.' };
  const pin = String(pinIn || '');
  if (!/^\d{4,8}$/.test(pin)) { fail(ip); return { status: 401, error: 'Wrong PIN.' }; }
  const owner = env('OWNER_PIN');
  if (owner && same(pin, owner)) return { scope: 'owner', slug: null };
  for (const m of await teamList()) {
    const c = configPin(m.slug);
    if ((c && same(pin, c)) || (!c && m.pinHash && checkHash(pin, m.pinHash))) return { scope: 'member', slug: m.slug };
  }
  fail(ip);
  return { status: 401, error: 'Wrong PIN.' };
}

// ---------------- edit sessions ----------------
const COOKIE = 'cc_edit', HOURS = 12;
export async function startEdit(scope, slug) {
  const db = await load(); db.editSessions ||= {};
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  for (const [k, v] of Object.entries(db.editSessions)) if (v.exp < now) delete db.editSessions[k];
  db.editSessions[sha(token).toString('hex')] = { scope, slug, exp: now + HOURS * 3600e3 };
  await save();
  return token;
}
const tokenOf = req => { const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`)); return m ? decodeURIComponent(m[1]) : ''; };
export async function editSession(req) {
  const t = tokenOf(req); if (!t) return null;
  const db = await load();
  const s = db.editSessions?.[sha(t).toString('hex')];
  if (!s || s.exp < Date.now()) return null;
  if (s.scope === 'member' && !(await getMember(s.slug))) return null;   // member was removed
  return { scope: s.scope, slug: s.slug };
}
export async function endEdit(req) {
  const t = tokenOf(req); if (!t) return;
  const db = await load(); if (db.editSessions) { delete db.editSessions[sha(t).toString('hex')]; await save(); }
}
export const editCookie = (token, secure) => `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${token ? HOURS * 3600 : 0}${secure ? '; Secure' : ''}`;
export const canEdit = (ses, slug) => !!ses && (ses.scope === 'owner' || ses.slug === slug);

// ---------------- profile changes ----------------
export async function updateMember(slug, body, ses) {
  const db = await load(); await teamList();
  const m = db.team.find(x => x.slug === slug);
  if (!m) return { status: 404, error: 'Unknown team member.' };
  if (body.n !== undefined) { const n = str(body.n, 24); if (!n) return { status: 400, error: 'Name can’t be empty.' }; m.n = n; }
  if (body.role !== undefined) m.role = str(body.role, 60);
  if (body.bio !== undefined) m.bio = str(body.bio, 600);
  if (body.sk !== undefined) m.sk = (Array.isArray(body.sk) ? body.sk : []).map(s => str(s, 24)).filter(Boolean).slice(0, 12);
  if (body.r !== undefined && ses.scope === 'owner' && RANKS.includes(body.r)) m.r = body.r;   // only owners change ranks
  await save();
  return { status: 200, member: publicMember(m) };
}

// Profile photos: already cropped to a square JPEG/WebP in the browser.
export async function setPhoto(slug, req) {
  const type = String(req.headers['content-type'] || '').split(';')[0];
  const ext = { 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/png': '.png' }[type];
  const size = Number(req.headers['content-length'] || 0);
  if (!ext) return { status: 415, error: 'Use a JPG, PNG or WebP picture.' };
  if (!size || size > 10 * 1024 * 1024) return { status: 413, error: 'Pictures must be under 10 MB.' };
  const db = await load(); await teamList();
  const m = db.team.find(x => x.slug === slug);
  if (!m) return { status: 404, error: 'Unknown team member.' };
  const dir = uploadsDir(); await mkdir(dir, { recursive: true });
  const file = crypto.randomUUID() + ext, dest = path.join(dir, file);
  await new Promise((ok, bad) => {
    let got = 0; const out = createWriteStream(dest, { flags: 'wx' });
    req.on('data', c => { got += c.length; if (got > 10 * 1024 * 1024) { req.destroy(); out.destroy(); bad(new Error('too big')); } });
    req.on('error', bad); out.on('error', bad); out.on('finish', ok); req.pipe(out);
  }).catch(async e => { await unlink(dest).catch(() => {}); throw e; });
  const old = m.img;
  m.img = `/uploads/${file}`; await save();
  if (old?.startsWith('/uploads/')) await unlink(path.join(dir, old.slice(9))).catch(() => {});
  return { status: 200, member: publicMember(m) };
}

// ---------------- team changes (owner PIN / owner panel only) ----------------
export async function addMember(body) {
  const db = await load(); await teamList();
  const n = str(body.n, 24);
  if (!n) return { status: 400, error: 'Give them a name.' };
  let base = n.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'member', slug = base, k = 2;
  while (db.team.some(m => m.slug === slug) || ['owner', 'team'].includes(slug)) slug = `${base}-${k++}`;
  const pin = newPin();
  const m = {
    slug, n, r: RANKS.includes(body.r) ? body.r : 'Team', img: 'logo.png', role: str(body.role, 60) || 'Creator',
    sk: (Array.isArray(body.sk) ? body.sk : []).map(s => str(s, 24)).filter(Boolean).slice(0, 12), bio: str(body.bio, 600),
    pinHash: hashPin(pin), order: Math.max(-1, ...db.team.map(x => x.order)) + 1, createdAt: Date.now(),
  };
  db.team.push(m); await save();
  return { status: 200, member: publicMember(m), pin };
}
export async function removeMember(slug) {
  const db = await load(); await teamList();
  const i = db.team.findIndex(m => m.slug === slug);
  if (i < 0) return { status: 404, error: 'Unknown team member.' };
  if (db.team.length <= 1) return { status: 400, error: 'The team needs at least one person.' };
  const [m] = db.team.splice(i, 1);
  const dir = uploadsDir();
  for (const it of (db.portfolio || []).filter(x => x.member === slug)) await unlink(path.join(dir, it.file)).catch(() => {});
  db.portfolio = (db.portfolio || []).filter(x => x.member !== slug);
  if (m.img?.startsWith('/uploads/')) await unlink(path.join(dir, m.img.slice(9))).catch(() => {});
  await save();
  return { status: 200 };
}
export async function resetPin(slug) {
  const db = await load(); await teamList();
  const m = db.team.find(x => x.slug === slug);
  if (!m) return { status: 404, error: 'Unknown team member.' };
  if (configPin(slug)) return { status: 400, error: `${m.n}'s PIN is set in config.js — change it there.` };
  const pin = newPin(); m.pinHash = hashPin(pin); await save();
  return { status: 200, pin };
}
export async function moveMember(slug, dir) {
  const db = await load(); const list = await teamList();
  const i = list.findIndex(m => m.slug === slug), j = i + (dir === 'up' ? -1 : 1);
  if (i < 0 || j < 0 || j >= list.length) return { status: 200 };
  [list[i].order, list[j].order] = [list[j].order, list[i].order]; await save();
  return { status: 200 };
}
