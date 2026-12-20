// Accounts: scrypt-hashed passwords + random session tokens in HttpOnly cookies.
import crypto from 'node:crypto';
import { load, save } from './db.js';

const SESSION_DAYS = 30;
const COOKIE = 'cc_session';
const sha = s => crypto.createHash('sha256').update(s).digest('hex');

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}
function checkPassword(pw, stored) {
  const [, saltHex, hashHex] = String(stored).split('$');
  if (!saltHex || !hashHex) return false;
  const want = Buffer.from(hashHex, 'hex');
  const got = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), want.length, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(want, got);
}

// Simple per-IP limiter for sign-in / sign-up.
const hits = new Map();
export function limited(ip, max = 10, windowMs = 10 * 60 * 1000) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < windowMs);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(k);
  list.push(now); hits.set(ip, list);
  return list.length > max;
}

export const publicUser = u => u && ({ id: u.id, username: u.username, email: u.email, discord: u.discord, createdAt: u.createdAt });

function clean(body) {
  const username = String(body.username || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const discord = String(body.discord || '').trim().replace(/^@/, '');
  const password = String(body.password || '');
  return { username, email, discord, password };
}

export async function signup(body) {
  const db = await load();
  const { username, email, discord, password } = clean(body);
  if (!/^[A-Za-z0-9_.]{3,20}$/.test(username)) return { error: 'Username must be 3–20 letters, numbers, _ or .' };
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) return { error: 'Enter a valid email.' };
  if (!/^[A-Za-z0-9_.]{2,32}$/.test(discord)) return { error: 'Enter your Discord username (2–32 characters).' };
  if (password.length < 8 || password.length > 200) return { error: 'Password needs at least 8 characters.' };
  if (db.users.some(u => u.username.toLowerCase() === username.toLowerCase())) return { error: 'That username is taken.' };
  if (db.users.some(u => u.email === email)) return { error: 'An account with that email already exists.' };
  const user = { id: crypto.randomUUID(), username, email, discord, pass: hashPassword(password), createdAt: Date.now() };
  db.users.push(user); await save();
  return { user };
}

export async function login(body) {
  const db = await load();
  const id = String(body.login || '').trim().toLowerCase(), pw = String(body.password || '');
  const user = db.users.find(u => u.email === id || u.username.toLowerCase() === id);
  // Always run a hash so response time doesn't reveal whether the account exists.
  const ok = user ? checkPassword(pw, user.pass) : (checkPassword(pw, hashPassword('x')), false);
  return ok ? { user } : { error: 'Wrong username/email or password.' };
}

export async function createSession(user) {
  const db = await load();
  const token = crypto.randomBytes(32).toString('base64url');
  for (const [k, v] of Object.entries(db.sessions)) if (v.exp < Date.now()) delete db.sessions[k];
  db.sessions[sha(token)] = { userId: user.id, exp: Date.now() + SESSION_DAYS * 864e5 };
  await save();
  return token;
}

export async function endSession(token) {
  const db = await load();
  if (token && db.sessions[sha(token)]) { delete db.sessions[sha(token)]; await save(); }
}

export async function userFromToken(token) {
  if (!token) return null;
  const db = await load();
  const s = db.sessions[sha(token)];
  if (!s || s.exp < Date.now()) return null;
  return db.users.find(u => u.id === s.userId) || null;
}

export const readCookie = (req) => {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : '';
};
export const sessionCookie = (token, secure) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_DAYS * 86400 : 0}${secure ? '; Secure' : ''}`;
