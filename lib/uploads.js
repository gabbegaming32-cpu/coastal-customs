// Where uploaded pictures and videos are kept (inside the data folder, so updates never wipe them).
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config.js';
export const uploadsDir = () => path.join(env('DATA_DIR') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data'), 'uploads');
