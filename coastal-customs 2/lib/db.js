// Tiny JSON-file database. Keeps everything in data/db.json (never served to visitors).
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config.js';

const dir = env('DATA_DIR') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const file = path.join(dir, 'db.json');
let db = null, writing = Promise.resolve();

export async function load() {
  if (db) return db;
  await mkdir(dir, { recursive: true });
  try { db = JSON.parse(await readFile(file, 'utf8')); } catch { db = {}; }
  db.users ||= []; db.sessions ||= {}; db.orders ||= [];
  return db;
}

// Writes are queued and atomic (temp file + rename) so a crash never corrupts the file.
export function save() {
  writing = writing.then(async () => {
    const tmp = file + '.tmp';
    await writeFile(tmp, JSON.stringify(db, null, 1));
    await rename(tmp, file);
  }).catch(err => console.error('DB save failed', err));
  return writing;
}

export const data = () => db;
