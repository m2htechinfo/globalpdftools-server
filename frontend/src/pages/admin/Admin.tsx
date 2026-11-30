import { useEffect, useState } from 'react';
import { LogOut, BarChart3, ToggleLeft, Palette, Search, Settings, AlertOctagon, Loader2 } from 'lucide-react';
import { API_BASE } from '../../lib/config';
import { TOOLS } from '../../data/tools';
import { inputCls, Field, PrimaryButton } from '../../components/ToolKit';

/** All admin calls: cookie session (httpOnly, SameSite=Strict) + X-Requested-With header (CSRF defence). */
async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const r = await fetch(`${API_BASE}/admin${path}`, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'gpt-admin', ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Error ${r.status}`), { status: r.status });
  return j;
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  return (
    <form className="max-w-sm mx-auto my-16 space-y-4 rounded-2xl border p-6 dark:border-slate-800" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setErr('');
      try { await api('/login', { method: 'POST', body: JSON.stringify({ email, password }) }); onDone(); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
    }}>
      <h1 className="text-xl font-bold">Admin sign in</h1>
      <Field label="Email"><input type="email" autoComplete="username" required className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password"><input type="password" autoComplete="current-password" required className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {err && <p className="text-red-600 text-sm" role="alert">{err}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-brand text-white py-2.5 font-semibold">{busy ? 'Signing in…' : 'Sign in'}</button>
      <p className="text-xs text-slate-500">No default password exists. Create the first admin with <code>npm run create-admin</code> on the server.</p>
    </form>
  );
}

type Tab = 'stats' | 'tools' | 'branding' | 'seo' | 'settings' | 'logs';
export default function Admin() {
  const [auth, setAuth] = useState<'loading' | 'in' | 'out' | 'offline'>('loading');
  const [tab, setTab] = useState<Tab>('stats');
  const [settings, setSettings] = useState<any>(null); const [stats, setStats] = useState<any>(null); const [logs, setLogs] = useState<any[]>([]);
  const [msg, setMsg] = useState('');
  const check = () => api('/me').then(() => setAuth('in')).catch((e) => setAuth(e.status === 401 ? 'out' : 'offline'));
  useEffect(() => { check(); document.title = 'Admin – Global PDF Tools'; }, []);
  useEffect(() => {
    if (auth !== 'in') return;
    api('/settings').then(setSettings); api('/stats').then(setStats); api('/logs').then((j) => setLogs(j.logs));
  }, [auth]);
  if (auth === 'loading') return <p className="p-10 flex gap-2 justify-center"><Loader2 className="animate-spin" />Loading…</p>;
  if (auth === 'offline') return <p className="p-10 text-center text-amber-700">Admin backend is not reachable. Start the backend server (see README).</p>;
  if (auth === 'out') return <Login onDone={check} />;
  const save = async (patch: any) => { try { const s = await api('/settings', { method: 'PUT', body: JSON.stringify(patch) }); setSettings(s); setMsg('Saved.'); } catch (e) { setMsg((e as Error).message); } setTimeout(() => setMsg(''), 2500); };
  const tabs: [Tab, any, string][] = [['stats', BarChart3, 'Dashboard'], ['tools', ToggleLeft, 'Tools'], ['branding', Palette, 'Branding'], ['seo', Search, 'SEO'], ['settings', Settings, 'Settings'], ['logs', AlertOctagon, 'Error logs']];
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 grid md:grid-cols-[200px_1fr] gap-6">
      <aside className="space-y-1">
        {tabs.map(([k, I, l]) => <button key={k} onClick={() => setTab(k)} className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${tab === k ? 'bg-brand text-white' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}><I size={16} />{l}</button>)}
        <button onClick={async () => { await api('/logout', { method: 'POST' }); setAuth('out'); }} className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50"><LogOut size={16} />Log out</button>
      </aside>
      <section className="space-y-5 min-w-0">
        {msg && <p className="rounded-lg bg-emerald-50 text-emerald-800 px-3 py-2 text-sm">{msg}</p>}
        {tab === 'stats' && stats && <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[['Total uses', stats.total], ['Today', stats.today], ['This month', stats.month], ['Server jobs (30d)', stats.serverJobs]].map(([l, v]) => <div key={l} className="rounded-2xl border p-4 dark:border-slate-800"><p className="text-xs text-slate-500">{l}</p><p className="text-2xl font-bold">{v ?? 0}</p></div>)}
          </div>
          <div className="rounded-2xl border p-4 dark:border-slate-800"><h2 className="font-semibold mb-3">Last 30 days</h2>
            <div className="flex items-end gap-1 h-40">{stats.daily.map((d: any) => { const max = Math.max(1, ...stats.daily.map((x: any) => x.count)); return <div key={d.day} title={`${d.day}: ${d.count}`} className="flex-1 bg-gradient-to-t from-brand to-violet rounded-t" style={{ height: `${(d.count / max) * 100}%` }} />; })}</div>
          </div>
          <div className="rounded-2xl border p-4 dark:border-slate-800"><h2 className="font-semibold mb-3">Top tools (this month)</h2>
            <table className="w-full text-sm"><tbody>{stats.topTools.map((x: any) => <tr key={x.tool_id} className="border-t dark:border-slate-800"><td className="py-1.5">{TOOLS.find((t) => t.id === x.tool_id)?.en[0] ?? x.tool_id}</td><td className="text-right">{x.count}</td></tr>)}</tbody></table>
          </div>
        </>}
        {tab === 'tools' && settings && <div className="rounded-2xl border divide-y dark:border-slate-800 dark:divide-slate-800">
          {TOOLS.map((t) => { const off = settings.disabledTools.includes(t.id); return (
            <label key={t.id} className="flex items-center justify-between px-4 py-2.5 text-sm"><span>{t.en[0]} <span className="text-slate-400 text-xs">({t.category}, {t.status})</span></span>
              <input type="checkbox" checked={!off} onChange={() => save({ disabledTools: off ? settings.disabledTools.filter((x: string) => x !== t.id) : [...settings.disabledTools, t.id] })} aria-label={`Enable ${t.en[0]}`} /></label>); })}
        </div>}
        {tab === 'branding' && settings && <BrandingForm settings={settings} save={save} />}
        {tab === 'seo' && settings && <SimpleForm settings={settings} save={save} fields={[['seoTitle', 'Default page title'], ['seoDescription', 'Default meta description'], ['ogImage', 'Open Graph image URL'], ['siteUrl', 'Public site URL (for sitemap)']]} />}
        {tab === 'settings' && settings && <div className="space-y-4">
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.maintenance} onChange={(e) => save({ maintenance: e.target.checked })} />Maintenance mode (shows a banner; server tools return 503)</label>
          <SimpleForm settings={settings} save={save} fields={[['maintenanceMessage', 'Maintenance message']]} />
          <Field label="Default language"><select className={inputCls} value={settings.defaultLang} onChange={(e) => save({ defaultLang: e.target.value })}><option value="en">English</option><option value="hi">हिंदी</option></select></Field>
          <label className="flex items-center gap-2"><input type="checkbox" checked={settings.usageTracking} onChange={(e) => save({ usageTracking: e.target.checked })} />Anonymous usage counting (tool + date only)</label>
          <Field label="Delete error logs older than (days)"><input type="number" min={1} max={365} className={inputCls} value={settings.logRetentionDays} onChange={(e) => save({ logRetentionDays: +e.target.value })} /></Field>
          <p className="text-sm">AI service: <b className={settings.aiConfigured ? 'text-emerald-600' : 'text-amber-600'}>{settings.aiConfigured ? 'Configured' : 'Not configured'}</b> (set AI_PROVIDER / AI_API_KEY in backend .env)</p>
        </div>}
        {tab === 'logs' && <div className="rounded-2xl border overflow-auto dark:border-slate-800"><table className="w-full text-xs"><thead><tr className="text-left bg-slate-50 dark:bg-slate-900"><th className="p-2">Time</th><th>Route</th><th>Status</th><th>Message</th></tr></thead>
          <tbody>{logs.map((l) => <tr key={l.id} className="border-t dark:border-slate-800"><td className="p-2 whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td><td>{l.route}</td><td>{l.status}</td><td className="break-all">{l.message}</td></tr>)}{!logs.length && <tr><td className="p-4 text-slate-500" colSpan={4}>No errors logged.</td></tr>}</tbody></table></div>}
      </section>
    </div>
  );
}

function SimpleForm({ settings, save, fields }: { settings: any; save: (p: any) => void; fields: [string, string][] }) {
  const [v, setV] = useState(() => Object.fromEntries(fields.map(([k]) => [k, settings[k] ?? ''])));
  return <div className="space-y-3">{fields.map(([k, l]) => <Field key={k} label={l}><input className={inputCls} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></Field>)}<PrimaryButton onClick={() => save(v)}>Save</PrimaryButton></div>;
}

function BrandingForm({ settings, save }: { settings: any; save: (p: any) => void }) {
  const [err, setErr] = useState('');
  return (
    <div className="space-y-4">
      <SimpleForm settings={settings} save={save} fields={[['siteName', 'Site name'], ['brand', 'Brand / organisation'], ['contactEmail', 'Contact email'], ['contactPhone', 'Contact phone'], ['contactAddress', 'Address']]} />
      <div className="rounded-xl border p-4 dark:border-slate-800 space-y-2">
        <p className="font-medium text-sm">Logo (SVG, PNG or WebP, max 512 KB)</p>
        <img src={settings.logoUrl} alt="Current logo" className="h-14" />
        <input type="file" accept="image/png,image/svg+xml,image/webp" onChange={async (e) => {
          const f = e.target.files?.[0]; if (!f) return; setErr('');
          const fd = new FormData(); fd.append('logo', f);
          const r = await fetch(`${API_BASE}/admin/logo`, { method: 'POST', body: fd, credentials: 'include', headers: { 'X-Requested-With': 'gpt-admin' } });
          const j = await r.json(); if (!r.ok) setErr(j.error); else save({ logoUrl: j.logoUrl });
        }} />
        {err && <p className="text-red-600 text-sm">{err}</p>}
      </div>
    </div>
  );
}
