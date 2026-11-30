import pg from 'pg';
import { config } from '../config.js';

let pool = null;
/** Tests inject a pg-mem pool via setPool. */
export function setPool(p) { pool = p; }
export function getPool() {
  if (!pool) {
    if (!config.databaseUrl) return null;
    pool = new pg.Pool({ connectionString: config.databaseUrl, max: 10, ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: true } : undefined });
  }
  return pool;
}
export async function query(text, params = []) {
  const p = getPool();
  if (!p) throw Object.assign(new Error('Database not configured'), { status: 503 });
  return p.query(text, params);
}
export const dbAvailable = () => !!getPool();
