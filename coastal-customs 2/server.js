// Coastal Customs — website, accounts, order tracking, Stripe + Discord. Needs Node 20+.
//   npm start   (or: node server.js)
// Only files inside ./public are served. config.js and data/ (accounts + orders) stay private.

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from './lib/db.js';
import { signup, login, createSession, endSession, userFromToken, readCookie, sessionCookie, publicUser, limited } from './lib/auth.js';
import { createOrder, handleStripe } from './lib/orders.js';
import { handleInteraction } from './lib/discord.js';
import { publicOrder } from './lib/shop.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.json': 'application/json' };

const readBody = req => new Promise((ok, fail) => {
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > 1e6) { req.destroy(); fail(new Error('too big')); } else chunks.push(c); });
  req.on('end', () => ok(Buffer.concat(chunks).toString('utf8'))); req.on('error', fail);
});
const send = (res, status, obj, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(obj));
};
const ipOf = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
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
  return send(res, 404, { error: 'Not found' });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    let file = path.normalize(path.join(root, decodeURIComponent(url.pathname)));
    if (!file.startsWith(root) || path.basename(file).startsWith('.')) { res.writeHead(403); return res.end('Forbidden'); }
    if ((await stat(file).catch(() => null))?.isDirectory()) file = path.join(file, 'index.html');
    const data = await readFile(file).catch(() => null);
    if (!data) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': file.endsWith('.html') ? 'no-cache' : 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (err) {
    if (err.code === 415 || err.code === 400) return send(res, err.code, { error: err.message });
    console.error(err); if (!res.headersSent) send(res, 500, { error: 'Server error' });
  }
}).listen(PORT, async () => { await load(); console.log(`Coastal Customs running on http://localhost:${PORT}`); });
