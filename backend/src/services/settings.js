import { query, dbAvailable } from '../database/db.js';
import { config } from '../config.js';
import { z } from 'zod';

export const DEFAULTS = {
  siteName: 'Global PDF Tools', brand: 'Global Online Center & CSC', logoUrl: '/logo.svg',
  contactEmail: '', contactPhone: '', contactAddress: '',
  disabledTools: [], maintenance: false, maintenanceMessage: '', defaultLang: 'en',
  seoTitle: 'Global PDF Tools – Free PDF & Document Tools', seoDescription: 'Free, private PDF and document tools.', ogImage: '/icon-512.png', siteUrl: '',
  usageTracking: true, logRetentionDays: 30
};

export const SettingsPatch = z.object({
  siteName: z.string().min(1).max(60), brand: z.string().max(80),
  logoUrl: z.string().max(300).regex(/^(\/|https:\/\/)/, 'Logo must be a site path or https URL'),
  contactEmail: z.string().max(120), contactPhone: z.string().max(40), contactAddress: z.string().max(300),
  disabledTools: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).max(200),
  maintenance: z.boolean(), maintenanceMessage: z.string().max(300), defaultLang: z.enum(['en', 'hi']),
  seoTitle: z.string().max(120), seoDescription: z.string().max(300), ogImage: z.string().max(300), siteUrl: z.string().max(200),
  usageTracking: z.boolean(), logRetentionDays: z.number().int().min(1).max(365)
}).partial().strict();

let cache = null, cacheAt = 0;
export async function getSettings() {
  if (!dbAvailable()) return { ...DEFAULTS };
  if (cache && Date.now() - cacheAt < 15000) return cache;
  const { rows } = await query('SELECT key, value FROM settings');
  cache = { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) }; cacheAt = Date.now();
  return cache;
}
export async function updateSettings(patch) {
  const data = SettingsPatch.parse(patch);
  for (const [k, v] of Object.entries(data)) {
    await query('INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()', [k, JSON.stringify(v)]);
  }
  cache = null;
  return getSettings();
}
export const aiConfigured = () => !!(config.ai.provider && config.ai.apiKey);
