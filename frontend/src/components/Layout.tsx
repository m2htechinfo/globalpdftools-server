import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Moon, Sun, Search, Menu, X, Languages, Download } from 'lucide-react';
import { useApp } from '../i18n';
import { TOOLS } from '../data/tools';
import type { SiteConfig } from '../lib/config';

export function Logo({ config }: { config: SiteConfig }) {
  return (
    <Link to="/" className="flex items-center gap-2 shrink-0" aria-label={config.siteName}>
      <img src={config.logoUrl} alt="" className="w-9 h-9" />
      <span className="leading-tight">
        <span className="block font-extrabold text-lg bg-gradient-to-r from-brand to-violet bg-clip-text text-transparent">{config.siteName}</span>
        <span className="block text-[10px] uppercase tracking-wider text-slate-500 -mt-0.5">{config.brand}</span>
      </span>
    </Link>
  );
}

export function ToolSearch({ big }: { big?: boolean }) {
  const { t, lang } = useApp(); const nav = useNavigate();
  const [q, setQ] = useState(''); const [open, setOpen] = useState(false);
  const res = q.trim() ? TOOLS.filter((x) => (x.en.join(' ') + ' ' + x.hi.join(' ') + ' ' + x.id).toLowerCase().includes(q.toLowerCase())).slice(0, 8) : [];
  return (
    <div className={`relative ${big ? 'w-full max-w-xl mx-auto' : 'w-full max-w-xs'}`}>
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => { if (e.key === 'Enter' && res[0]) nav(`/tools/${res[0].id}`); }}
        placeholder={t('search')} aria-label={t('search')} role="combobox" aria-expanded={open && res.length > 0}
        className={`w-full rounded-full border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900 pl-10 pr-4 ${big ? 'py-3.5 text-base shadow-card' : 'py-2 text-sm'} focus:outline-none focus:ring-2 focus:ring-brand`} />
      {open && res.length > 0 && (
        <ul role="listbox" className="absolute z-40 mt-2 w-full rounded-2xl border bg-white dark:bg-slate-900 dark:border-slate-800 shadow-xl overflow-hidden">
          {res.map((x) => <li key={x.id}><Link to={`/tools/${x.id}`} className="block px-4 py-2.5 hover:bg-brand-50 dark:hover:bg-slate-800 text-sm">{lang === 'hi' ? x.hi[0] : x.en[0]} <span className="text-slate-400">· {lang === 'hi' ? x.hi[1] : x.en[1]}</span></Link></li>)}
        </ul>
      )}
    </div>
  );
}

function InstallButton() {
  const [evt, setEvt] = useState<any>(null);
  useEffect(() => { const h = (e: Event) => { e.preventDefault(); setEvt(e); }; window.addEventListener('beforeinstallprompt', h); return () => window.removeEventListener('beforeinstallprompt', h); }, []);
  if (!evt) return null;
  return <button onClick={() => { evt.prompt(); setEvt(null); }} className="hidden sm:inline-flex items-center gap-1 rounded-full bg-accent text-white px-3 py-1.5 text-sm font-medium"><Download size={14} />Install app</button>;
}

export function Layout({ config, children }: { config: SiteConfig; children: ReactNode }) {
  const { t, lang, setLang, dark, setDark } = useApp();
  const [menu, setMenu] = useState(false);
  const navCls = ({ isActive }: { isActive: boolean }) => `px-3 py-2 rounded-lg text-sm font-medium ${isActive ? 'text-brand' : 'hover:text-brand'}`;
  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-3 focus:bg-white">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-slate-200/70 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center gap-4">
          <Logo config={config} />
          <nav className="hidden lg:flex items-center gap-1 ml-4" aria-label="Main">
            <NavLink to="/#all-tools" className={navCls({ isActive: false })}>{t('allTools')}</NavLink>
            <NavLink to="/category/organize" className={navCls}>PDF</NavLink>
            <NavLink to="/category/convert" className={navCls}>Convert</NavLink>
            <NavLink to="/category/csc" className={navCls}>CSC</NavLink>
            <NavLink to="/category/image" className={navCls}>Image</NavLink>
          </nav>
          <div className="flex-1 hidden md:flex justify-end"><ToolSearch /></div>
          <div className="flex items-center gap-1 ml-auto md:ml-0">
            <InstallButton />
            <button onClick={() => setLang(lang === 'en' ? 'hi' : 'en')} className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Switch language"><Languages size={16} />{lang === 'en' ? 'हिंदी' : 'EN'}</button>
            <button onClick={() => setDark(!dark)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Toggle dark mode">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
            <button onClick={() => setMenu(!menu)} className="lg:hidden p-2 rounded-lg" aria-label="Menu" aria-expanded={menu}>{menu ? <X /> : <Menu />}</button>
          </div>
        </div>
        {menu && <div className="lg:hidden border-t dark:border-slate-800 px-4 py-3 space-y-3 bg-white dark:bg-slate-950" onClick={() => setMenu(false)}>
          <div className="md:hidden" onClick={(e) => e.stopPropagation()}><ToolSearch big /></div>
          {['organize', 'compress', 'convert', 'edit', 'security', 'ocr', 'csc', 'image', 'utility', 'ai'].map((c) => <Link key={c} to={`/category/${c}`} className="block py-1.5 capitalize">{c === 'csc' ? 'CSC Special Tools' : c}</Link>)}
        </div>}
      </header>
      {config.maintenance && <div className="bg-accent text-white text-center text-sm py-2 px-4">{config.maintenanceMessage || 'Scheduled maintenance in progress. Some server tools may be unavailable.'}</div>}
      <main id="main" className="flex-1">{children}</main>
      <footer className="border-t border-slate-200 dark:border-slate-800 mt-16 bg-slate-50 dark:bg-slate-900/50">
        <div className="max-w-7xl mx-auto px-4 py-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div className="space-y-3"><Logo config={config} /><p className="text-slate-500">Free PDF & document tools. Private by design.</p></div>
          <div><h3 className="font-semibold mb-2">PDF</h3>{['merge-pdf', 'split-pdf', 'compress-pdf', 'pdf-to-word', 'edit-pdf'].map((id) => <Link key={id} to={`/tools/${id}`} className="block py-1 text-slate-600 dark:text-slate-400 hover:text-brand">{TOOLS.find((x) => x.id === id)![lang][0]}</Link>)}</div>
          <div><h3 className="font-semibold mb-2">CSC</h3>{['passport-photo', 'signature-resizer', 'id-card-pdf', 'document-resize'].map((id) => <Link key={id} to={`/tools/${id}`} className="block py-1 text-slate-600 dark:text-slate-400 hover:text-brand">{TOOLS.find((x) => x.id === id)![lang][0]}</Link>)}</div>
          <div><h3 className="font-semibold mb-2">{config.brand}</h3>
            {[['/about', t('about')], ['/contact', t('contact')], ['/privacy', t('privacyPolicy')], ['/terms', t('terms')]].map(([h, l]) => <Link key={h} to={h} className="block py-1 text-slate-600 dark:text-slate-400 hover:text-brand">{l}</Link>)}
          </div>
        </div>
        <p className="text-center text-xs text-slate-500 pb-6">© {new Date().getFullYear()} {config.brand}. {config.siteName} is an independent utility and is not affiliated with any government body.</p>
        <p className="text-center text-xs text-slate-500 pb-6 -mt-4">M2H Tech Info · Built by MM Husain</p>
      </footer>
    </div>
  );
}
