/** Public site config from the backend (admin-managed). Falls back to defaults when offline / no backend. */
export interface SiteConfig {
  siteName: string; brand: string; logoUrl: string; disabledTools: string[]; maintenance: boolean; maintenanceMessage: string;
  serverAvailable: boolean; aiConfigured: boolean; defaultLang: 'en' | 'hi';
}
export const DEFAULT_CONFIG: SiteConfig = {
  siteName: 'Global PDF Tools', brand: 'Global Online Center & CSC', logoUrl: '/logo.svg', disabledTools: [],
  maintenance: false, maintenanceMessage: '', serverAvailable: false, aiConfigured: false, defaultLang: 'en'
};
export const API_BASE: string = (import.meta.env.VITE_API_BASE as string) || '/api';

export async function fetchConfig(): Promise<SiteConfig> {
  try {
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 4000);
    const r = await fetch(`${API_BASE}/public/config`, { signal: ctrl.signal, cache: 'no-store' });
    clearTimeout(t);
    if (!r.ok) throw new Error();
    return { ...DEFAULT_CONFIG, ...(await r.json()), serverAvailable: true };
  } catch { return DEFAULT_CONFIG; }
}

export function trackUsage(toolId: string) {
  // Anonymous counter only (tool id). No file names, no content, no IP stored client-side.
  try { navigator.sendBeacon?.(`${API_BASE}/public/usage`, new Blob([JSON.stringify({ toolId })], { type: 'application/json' })); } catch { /* offline */ }
}

const RECENT_KEY = 'gpt.recent';
export const getRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); } catch { return []; } };
export const pushRecent = (id: string) => localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...getRecent().filter((x) => x !== id)].slice(0, 8)));
