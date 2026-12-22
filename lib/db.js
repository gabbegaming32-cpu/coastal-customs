// Tiny JSON-file database. Keeps everything in data/db.json (never served to visitors).
// data/db.backup.json is the last good copy, made every time the server starts.
import { readFile, writeFile, rename, mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config.js';

const dir = env('DATA_DIR') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const file = path.join(dir, 'db.json'), backup = path.join(dir, 'db.backup.json');
let db = null, loading = null, writing = Promise.resolve();

const read = async f => { try { return JSON.parse(await readFile(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; if (e instanceof SyntaxError) return undefined; throw e; } };

async function open() {
  await mkdir(dir, { recursive: true });
  let d = await read(file);                        // null = no file yet, undefined = damaged
  if (d) await copyFile(file, backup).catch(() => {});
  else {
    if (d === undefined) {                         // never overwrite a damaged file: keep it to the side
      const aside = path.join(dir, `db.damaged-${Date.now()}.json`);
      await rename(file, aside);
      console.error(`⚠️  data/db.json was damaged. It was kept as ${path.basename(aside)} and the last backup was used.`);
    }
    d = (await read(backup)) || {};
  }
  d.users ||= []; d.sessions ||= {}; d.orders ||= [];
  return d;
}
// Everyone who asks at the same moment shares one load, so there is only ever one copy in memory.
export async function load() {
  if (db) return db;
  loading ||= open();
  try { return (db = await loading); } catch (e) { loading = null; throw e; }
}

// Writes are queued and atomic (temp file + rename) so a crash never corrupts the file.
// If saving fails (disk full, no permission) the caller finds out instead of thinking it worked.
export function save() {
  const job = writing.then(async () => {
    const tmp = file + '.tmp';
    await writeFile(tmp, JSON.stringify(db, null, 1));
    await rename(tmp, file);
  });
  writing = job.catch(err => console.error('Could not save data/db.json:', err.message));
  return job;
}

export const data = () => db;
