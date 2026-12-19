// Reads a setting: environment variable first, then config.js.
import config from '../config.js';
export const env = k => process.env[k] || config[k] || '';
