// Usage: npm run create-admin  (prompts) or ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run create-admin
import readline from 'node:readline/promises';
import bcrypt from 'bcryptjs';
import { query, getPool } from '../src/database/db.js';
import { migrate } from '../src/database/migrate.js';

if (!getPool()) { console.error('Set DATABASE_URL first.'); process.exit(1); }
await migrate();
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const email = process.env.ADMIN_EMAIL || (await rl.question('Admin email: '));
const password = process.env.ADMIN_PASSWORD || (await rl.question('Password (min 12 chars): '));
rl.close();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { console.error('Invalid email.'); process.exit(1); }
if (password.length < 12 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) { console.error('Password must be at least 12 characters and include letters and numbers.'); process.exit(1); }
const hash = await bcrypt.hash(password, 12);
await query('INSERT INTO admins (email, password_hash) VALUES ($1,$2) ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, failed_attempts = 0, locked_until = NULL', [email, hash]);
console.log(`Admin ${email} saved.`);
process.exit(0);
