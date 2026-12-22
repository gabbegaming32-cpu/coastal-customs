// Coastal Customs — website, accounts, order tracking, Stripe + Discord. Needs Node 20+.
//   npm start   (or: node server.js)
// Only files inside ./public are served. config.js and data/ (accounts + orders) stay private.

import http from 'node:http';
import zlib from 'node:zlib';
import { env } from './lib/config.js';
import { readFile, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './lib/db.js';
import { signup, login, createSession, endSession, userFromToken, readCookie, sessionCookie, publicUser, limited } from './lib/auth.js';
import { createOrder, handleStripe } from './lib/orders.js';
import { handleInteraction, editOrder } from './lib/discord.js';
import { ownerLogin, isOwner, ownerLogout, ownerCookie, listPortfolio, addPortfolio, deletePortfolio, editPortfolio, itemOwner, allWork, moveOrder, uploadsDir } from './lib/owner.js';
import { teamList, publicMember, getMember, unlock, startEdit, editSession, endEdit, editCookie, canEdit, updateMember, setPhoto, addMember, removeMember, resetPin, moveMember } from './lib/team.js';
import { publicOrder } from './lib/shop.js';
import { publicSale, now } from './lib/sale.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.gif': 'image/gif', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json' };

const BOOT = Math.random().toString(36).slice(2, 10);   // which running copy answered (upload check uses it)

const readBody = req => new Promise((ok, fail) => {
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > 1e6) { req.destroy(); fail(new Error('too big')); } else chunks.push(c); });
  req.on('end', () => ok(Buffer.concat(chunks).toString('utf8'))); req.on('error', fail);
});
const SECURITY = {
  'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
const send = (res, status, obj, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SECURITY, ...headers });
  res.end(JSON.stringify(obj));
};
// The proxy in front of us appends the real client IP last, so use the last entry (the first can be faked).
const ipOf = req => (String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean).pop() || req.socket.remoteAddress || '');
const isHttps = req => req.headers['x-forwarded-proto'] === 'https' || req.socket.encrypted;

async function jsonBody(req) {
  if (!String(req.headers['content-type'] || '').includes('application/json')) throw Object.assign(new Error('JSON only'), { code: 415 });
  try { return JSON.parse(await readBody(req) || '{}'); } catch { throw Object.assign(new Error('Bad JSON'), { code: 400 }); }
}

async function api(req, res, url) {
  const p = url.pathname, m = req.method;
  const user = await userFromToken(readCookie(req));

  if (p === '/api/health') return send(res, 200, { ok: true, app: 'coastal-customs' });

  if (p === '/api/stripe-webhook') {
    if (m !== 'POST') return send(res, 200, { ok: true, msg: 'Coastal Customs order webhook is running.' });
    const r = await handleStripe(await readBody(req), req.headers['stripe-signature']);
    res.writeHead(r.status, { 'Content-Type': 'text/plain' }); return res.end(r.body);
  }
  if (p === '/api/discord/interactions' && m === 'POST') {
    const r = await handleInteraction(await readBody(req), req.headers['x-signature-ed25519'], req.headers['x-signature-timestamp']);
    if (r.json) return send(res, r.status, r.json);
    res.writeHead(r.status, { 'Content-Type': 'text/plain' }); return res.end(r.body);
  }

  if (p === '/api/auth/me' && m === 'GET') return send(res, 200, { user: publicUser(user) });
  if ((p === '/api/auth/signup' || p === '/api/auth/login') && m === 'POST') {
    if (limited(ipOf(req))) return send(res, 429, { error: 'Too many tries. Wait a few minutes and try again.' });
    const body = await jsonBody(req);
    const r = p.endsWith('signup') ? await signup(body) : await login(body);
    if (r.error) return send(res, 400, { error: r.error });
    const token = await createSession(r.user);
    return send(res, 200, { user: publicUser(r.user) }, { 'Set-Cookie': sessionCookie(token, isHttps(req)) });
  }
  if (p === '/api/auth/logout' && m === 'POST') {
    await endSession(readCookie(req));
    return send(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie('', isHttps(req)) });
  }

  if (p === '/api/orders') {
    if (!user) return send(res, 401, { error: 'Sign in first.' });
    if (m === 'GET') {
      const db = await load();
      const mine = db.orders.filter(o => o.userId === user.id).sort((a, b) => b.createdAt - a.createdAt).map(publicOrder);
      return send(res, 200, { orders: mine });
    }
    if (m === 'POST') {
      const r = await createOrder(user, await jsonBody(req));
      return r.error ? send(res, 400, { error: r.error }) : send(res, 200, r);
    }
  }
  // Guest lookup: order ID + the Discord username used at checkout must both match.
  if (p === '/api/track' && m === 'GET') {
    if (limited('track:' + ipOf(req), 40)) return send(res, 429, { error: 'Too many lookups. Try again soon.' });
    const id = String(url.searchParams.get('id') || '').trim().toUpperCase();
    const dc = String(url.searchParams.get('discord') || '').trim().replace(/^@/, '').toLowerCase();
    const db = await load();
    const o = db.orders.find(x => x.id === id && String(x.discord || '').toLowerCase() === dc);
    return o ? send(res, 200, { order: publicOrder(o) }) : send(res, 404, { error: 'No order found with that ID and Discord username.' });
  }
  if (p === '/api/sale' && m === 'GET') return send(res, 200, publicSale());
  // ---- portfolios (public) ----
  if (p === '/api/work' && m === 'GET') return send(res, 200, { items: await allWork(), boot: BOOT });
  if (p === '/api/team' && m === 'GET') return send(res, 200, { team: (await teamList()).map(publicMember) });
  const pm = p.match(/^\/api\/portfolio\/([a-z0-9-]{1,24})$/);
  if (pm && m === 'GET') {
    if (!(await getMember(pm[1]))) return send(res, 404, { error: 'Unknown team member.' });
    return send(res, 200, { items: await listPortfolio(pm[1]) });
  }

  // ---- hidden PIN edit mode ----
  if (p.startsWith('/api/edit/')) {
    const ses = (await editSession(req)) || ((await isOwner(req)) ? { scope: 'owner', slug: null } : null);
    if (p === '/api/edit/me' && m === 'GET') return send(res, 200, { edit: await editSession(req) });   // edit mode only turns on with a PIN
    if (m !== 'GET' && req.headers['x-cc'] !== '1') return send(res, 403, { error: 'Bad request.' });
    if (p === '/api/edit/unlock' && m === 'POST') {
      const r = await unlock((await jsonBody(req)).pin, ipOf(req));
      if (r.error) return send(res, r.status, { error: r.error });
      const token = await startEdit(r.scope, r.slug);
      return send(res, 200, { edit: { scope: r.scope, slug: r.slug } }, { 'Set-Cookie': editCookie(token, isHttps(req)) });
    }
    if (p === '/api/edit/lock' && m === 'POST') { await endEdit(req); return send(res, 200, { ok: true }, { 'Set-Cookie': editCookie('', isHttps(req)) }); }
    if (!ses) return send(res, 401, { error: 'Locked. Enter your PIN first.' });
    const deny = () => send(res, 403, { error: 'Your PIN can only edit your own profile.' });

    const mm = p.match(/^\/api\/edit\/member\/([a-z0-9-]{1,24})(\/photo|\/pin|\/move)?$/);
    if (mm) {
      const [, slug, sub] = mm;
      if (!sub && m === 'PATCH') { if (!canEdit(ses, slug)) return deny(); const r = await updateMember(slug, await jsonBody(req), ses); return send(res, r.status, r.error ? { error: r.error } : { member: r.member }); }
      if (sub === '/photo' && m === 'POST') {
        if (!canEdit(ses, slug)) { req.resume(); return deny(); }
        try { const r = await setPhoto(slug, req); if (r.error) req.resume(); return send(res, r.status, r.error ? { error: r.error } : { member: r.member }); }
        catch { return send(res, 413, { error: 'Pictures must be under 10 MB.' }); }
      }
      if (ses.scope !== 'owner') return send(res, 403, { error: 'Only the owner PIN can do that.' });
      if (sub === '/pin' && m === 'POST') { const r = await resetPin(slug); return send(res, r.status, r.error ? { error: r.error } : { pin: r.pin }); }
      if (sub === '/move' && m === 'POST') { const r = await moveMember(slug, (await jsonBody(req)).dir); return send(res, r.status, { ok: true }); }
      if (!sub && m === 'DELETE') { const r = await removeMember(slug); return send(res, r.status, r.error ? { error: r.error } : { ok: true }); }
    }
    if (p === '/api/edit/team' && m === 'POST') {
      if (ses.scope !== 'owner') return send(res, 403, { error: 'Only the owner PIN can add people.' });
      const r = await addMember(await jsonBody(req));
      return send(res, r.status, r.error ? { error: r.error } : { member: r.member, pin: r.pin });
    }
    if (p === '/api/edit/portfolio' && m === 'POST') {
      let who = ''; try { who = decodeURIComponent(String(req.headers['x-member'] || '')).toLowerCase(); } catch {}
      if (!canEdit(ses, who)) { req.resume(); return deny(); }
      try { const r = await addPortfolio(req); if (r.error) req.resume(); return send(res, r.status, r.error ? { error: r.error } : { item: r.item }); }
      catch (e) { return send(res, e.code === 413 ? 413 : 500, { error: e.code === 413 ? 'That file is over 300 MB.' : 'Upload failed — try again.' }); }
    }
    const im = p.match(/^\/api\/edit\/portfolio\/([0-9a-f-]{36})$/);
    if (im) {
      const who = await itemOwner(im[1]);
      if (!who) return send(res, 404, { error: 'Not found.' });
      if (!canEdit(ses, who)) return deny();
      if (m === 'PATCH') { const r = await editPortfolio(im[1], await jsonBody(req)); return send(res, r.status, r.error ? { error: r.error } : { item: r.item }); }
      if (m === 'DELETE') { await deletePortfolio(im[1]); return send(res, 200, { ok: true }); }
    }
    return send(res, 404, { error: 'Not found' });
  }

  // ---- owner panel (secret) ----
  if (p === '/api/owner/login' && m === 'POST') {
    if (limited('owner:' + ipOf(req), 6, 15 * 60 * 1000)) return send(res, 429, { error: 'Too many tries. Wait 15 minutes.' });
    const r = await ownerLogin(await jsonBody(req));
    if (r.error) return send(res, 401, { error: r.error });
    return send(res, 200, { ok: true }, { 'Set-Cookie': ownerCookie(r.token, isHttps(req)) });
  }
  if (p.startsWith('/api/owner/')) {
    const owner = await isOwner(req);
    if (p === '/api/owner/me') return send(res, 200, { owner });
    if (p === '/api/owner/logout' && m === 'POST') { await ownerLogout(req); return send(res, 200, { ok: true }, { 'Set-Cookie': ownerCookie('', isHttps(req)) }); }
    if (!owner) return send(res, 401, { error: 'Owner sign-in needed.' });
    if (req.headers['x-cc'] !== '1') return send(res, 403, { error: 'Bad request.' });   // blocks cross-site form posts
    if (p === '/api/owner/portfolio' && m === 'POST') {
      try { const r = await addPortfolio(req); if (r.error) req.resume(); return send(res, r.status, r.error ? { error: r.error } : { item: r.item }); }
      catch (e) { return send(res, e.code === 413 ? 413 : 500, { error: e.code === 413 ? 'That file is over 300 MB.' : 'Upload failed — try again.' }); }
    }
    const dm = p.match(/^\/api\/owner\/portfolio\/([0-9a-f-]{36})$/);
    if (dm && m === 'DELETE') return (await deletePortfolio(dm[1])) ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Not found.' });
    if (p === '/api/owner/orders' && m === 'GET') {
      const db = await load();
      return send(res, 200, { orders: [...db.orders].filter(o => o.status !== 'pending').sort((a, b) => b.createdAt - a.createdAt).slice(0, 200).map(o => ({ ...publicOrder(o), email: o.email, amount: o.amount })) });
    }
    const om = p.match(/^\/api\/owner\/orders\/(CC-[A-Z0-9]{6})\/(go|back)$/);
    if (om && m === 'POST') {
      const o = await moveOrder(om[1], om[2]);
      if (!o) return send(res, 404, { error: 'Order not found.' });
      editOrder(o);
      return send(res, 200, { order: publicOrder(o) });
    }
  }
  return send(res, 404, { error: 'Not found' });
}

// Serves uploaded portfolio files, with byte ranges so videos play (and seek) on iPhones.
async function serveUpload(req, res, name) {
  if (!/^[0-9a-f-]{36}\.(jpg|png|webp|gif|mp4|webm|mov)$/.test(name)) { res.writeHead(404); return res.end(); }
  const file = path.join(uploadsDir(), name);
  const st = await stat(file).catch(() => null);
  if (!st) { res.writeHead(404); return res.end(); }
  const type = TYPES[path.extname(name)] || 'application/octet-stream';
  const base = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=604800', ...SECURITY };
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (r) {
    let start = r[1] === '' ? st.size - Number(r[2]) : Number(r[1]);
    let end = r[1] !== '' && r[2] !== '' ? Number(r[2]) : st.size - 1;
    end = Math.min(end, st.size - 1);
    if (isNaN(start) || start < 0 || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
    return req.method === 'HEAD' ? res.end() : createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { ...base, 'Content-Length': st.size });
  return req.method === 'HEAD' ? res.end() : createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname.startsWith('/uploads/') && (req.method === 'GET' || req.method === 'HEAD')) return await serveUpload(req, res, url.pathname.slice(9));
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    let rel; try { rel = decodeURIComponent(url.pathname); } catch { res.writeHead(400, { 'Content-Type': 'text/plain', ...SECURITY }); return res.end('Bad request'); }
    let file = path.normalize(path.join(root, rel));
    if (!file.startsWith(root) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end('Forbidden'); }
    if ((await stat(file).catch(() => null))?.isDirectory()) file = path.join(file, 'index.html');
    let data = await readFile(file).catch(() => null);
    if (!data && !path.extname(file)) { file = path.join(root, 'index.html'); data = await readFile(file).catch(() => null); } // /track → the site
    if (!data) { res.writeHead(404, { 'Content-Type': 'text/plain', ...SECURITY }); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase();
    if (ext === '.html') data = Buffer.from(data.toString('utf8').replaceAll('%SITE_URL%/banner.jpg', now() < publicSale().end ? '%SITE_URL%/xmas/banner-wide.jpg' : '%SITE_URL%/banner.jpg').replaceAll('%SITE_URL%', env('SITE_URL') || `https://${req.headers.host}`));
    const headers = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': ext === '.html' || ext === '.js' || ext === '.css' ? 'no-cache' : 'public, max-age=86400', ...SECURITY };
    if (/\.(html|js|css|svg|json)$/.test(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { data = zlib.gzipSync(data); headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding'; }
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (err) {
    if (err.code === 415 || err.code === 400) return send(res, err.code, { error: err.message });
    console.error(err); if (!res.headersSent) send(res, 500, { error: 'Server error' });
  }
}).listen(PORT, async () => {
  await load();
  console.log(`Coastal Customs running on http://localhost:${PORT}`);
  // The PIN pad takes exactly 6 digits, so warn if config.js has anything else.
  const pins = { OWNER_PIN: env('OWNER_PIN'), ...Object.fromEntries(Object.entries((await import('./config.js')).default.PINS || {}).map(([k, v]) => [`PINS.${k}`, String(v)])) };
  for (const [k, v] of Object.entries(pins)) if (v && !/^\d{6}$/.test(v)) console.warn(`⚠️  ${k} in config.js must be exactly 6 digits (it is "${v}") or it can't be typed on the PIN pad.`);
});
