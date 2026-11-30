import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Trash2, UserX, MousePointerClick, UploadCloud, DownloadCloud, Upload } from 'lucide-react';
import { TOOLS, CATEGORIES, type ToolDef } from '../data/tools';
import { useApp } from '../i18n';
import Icon from '../components/Icon';
import { ToolSearch } from '../components/Layout';
import { getRecent, type SiteConfig } from '../lib/config';
import { setHandoff } from '../lib/handoff';
import { useSeo } from '../lib/seo';

export function ToolCard({ tool }: { tool: ToolDef }) {
  const { lang, t } = useApp();
  const badge = tool.status === 'browser' ? ['bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300', t('onDevice')] : tool.status === 'server' ? ['bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300', t('needsServer')] : ['bg-violet/10 text-violet', t('aiOptional')];
  return (
    <Link to={`/tools/${tool.id}`} className="group rise flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-card hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-lg transition">
      <span className={`grid place-items-center w-11 h-11 rounded-xl text-white bg-gradient-to-br ${tool.category === 'csc' ? 'from-accent to-orange-600' : tool.category === 'ai' ? 'from-violet to-fuchsia-600' : 'from-brand to-violet'} group-hover:scale-105 transition`}><Icon name={tool.icon} size={22} /></span>
      <span className="font-semibold">{lang === 'hi' ? tool.hi[0] : tool.en[0]}</span>
      <span className="text-sm text-slate-500 dark:text-slate-400 flex-1">{lang === 'hi' ? tool.hi[1] : tool.en[1]}</span>
      <span className={`self-start text-[11px] font-medium rounded-full px-2 py-0.5 ${badge[0]}`}>{badge[1]}</span>
    </Link>
  );
}

export function Grid({ tools }: { tools: ToolDef[] }) {
  return <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">{tools.map((x) => <ToolCard key={x.id} tool={x} />)}</div>;
}

export default function Home({ config }: { config: SiteConfig }) {
  const { t, lang } = useApp(); const nav = useNavigate();
  const visible = TOOLS.filter((x) => !config.disabledTools.includes(x.id));
  const [recent, setRecent] = useState<string[]>([]);
  const [dropped, setDropped] = useState<File[] | null>(null);
  const [over, setOver] = useState(false);
  useEffect(() => setRecent(getRecent()), []);
  useSeo('Global PDF Tools – Free PDF & Document Tools', 'Merge, split, compress, convert, edit and OCR PDFs for free. Passport photo maker, signature resizer and CSC document tools.');
  const isPdf = dropped?.some((f) => f.type === 'application/pdf');
  const suggestions = dropped ? visible.filter((x) => x.status !== 'ai' && x.accept.some((a) => dropped.some((f) => a === f.type || (a === 'office' && /\.(docx?|xlsx?|pptx?)$/i.test(f.name))))).slice(0, 12) : [];
  return (
    <>
      <section className="hero-bg">
        <div className="max-w-5xl mx-auto px-4 pt-14 pb-12 text-center space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/80 dark:bg-slate-900 border border-brand/20 px-3 py-1 text-xs font-medium text-brand"><ShieldCheck size={14} />100% free · No sign-up · Private</p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            <span className="bg-gradient-to-r from-brand via-violet to-brand bg-clip-text text-transparent">{t('heroTitle')}</span>
          </h1>
          <p className="text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">{t('heroSub')}</p>
          <ToolSearch big />
          <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); setDropped(Array.from(e.dataTransfer.files)); }}
            className={`rounded-3xl border-2 border-dashed p-8 transition ${over ? 'border-violet bg-violet/5' : 'border-brand/30 bg-white/70 dark:bg-slate-900/70'}`}>
            {!dropped ? (
              <label className="cursor-pointer flex flex-col items-center gap-3">
                <span className="grid place-items-center w-16 h-16 rounded-full bg-gradient-to-br from-brand to-violet text-white shadow-lg"><Upload /></span>
                <span className="font-semibold">{t('dropHere')}</span>
                <span className="text-sm text-slate-500">{t('dropHint', { mb: 100 })}</span>
                <input type="file" hidden multiple accept=".pdf,image/*,.doc,.docx,.xls,.xlsx,.ppt,.pptx" onChange={(e) => e.target.files && setDropped(Array.from(e.target.files))} />
              </label>
            ) : (
              <div className="space-y-4 text-left">
                <p className="font-semibold text-center">{dropped.length} file(s) ready. {lang === 'hi' ? 'टूल चुनें:' : 'What would you like to do?'}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {(isPdf ? suggestions : suggestions).map((x) => <button key={x.id} onClick={() => { setHandoff(dropped); nav(`/tools/${x.id}`); }} className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm hover:bg-brand hover:text-white transition"><Icon name={x.icon} size={14} />{lang === 'hi' ? x.hi[0] : x.en[0]}</button>)}
                  {!suggestions.length && <p className="text-sm text-red-600">No tool accepts this file type.</p>}
                </div>
                <p className="text-center"><button className="text-sm text-slate-500 underline" onClick={() => setDropped(null)}>{t('startOver')}</button></p>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 space-y-16">
        {recent.length > 0 && <section><h2 className="text-xl font-bold mb-4">{t('recent')}</h2><Grid tools={recent.map((id) => visible.find((x) => x.id === id)!).filter(Boolean)} /></section>}
        <section><h2 className="text-2xl font-bold mb-5">{t('popular')}</h2><Grid tools={visible.filter((x) => x.popular)} /></section>

        <section id="all-tools" className="scroll-mt-20 space-y-12">
          <h2 className="text-2xl font-bold">{t('allTools')}</h2>
          {CATEGORIES.map((c) => {
            const list = visible.filter((x) => x.category === c.id); if (!list.length) return null;
            return (
              <div key={c.id} id={c.id} className="scroll-mt-20">
                <h3 className={`flex items-center gap-2 text-lg font-bold mb-4 ${c.id === 'csc' ? 'text-accent' : ''}`}><Icon name={c.icon} size={20} />{lang === 'hi' ? c.hi : c.en}<Link to={`/category/${c.id}`} className="ml-auto text-sm font-medium text-brand">View →</Link></h3>
                <Grid tools={list} />
              </div>
            );
          })}
        </section>

        <section>
          <h2 className="text-2xl font-bold mb-6 text-center">{t('howItWorks')}</h2>
          <div className="grid sm:grid-cols-3 gap-6">
            {[[MousePointerClick, t('step1'), t('step1d')], [UploadCloud, t('step2'), t('step2d')], [DownloadCloud, t('step3'), t('step3d')]].map(([I, h, d]: any, i) => (
              <div key={i} className="text-center rounded-2xl p-6 bg-gradient-to-b from-brand-50 to-white dark:from-slate-900 dark:to-slate-950 border dark:border-slate-800">
                <span className="mx-auto grid place-items-center w-12 h-12 rounded-full bg-brand text-white mb-3"><I /></span>
                <p className="font-semibold">{i + 1}. {h}</p><p className="text-sm text-slate-500 mt-1">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-gradient-to-br from-brand to-violet text-white p-8 sm:p-12">
          <h2 className="text-2xl font-bold mb-6">{t('privacyTitle')}</h2>
          <div className="grid sm:grid-cols-3 gap-6">
            {[[ShieldCheck, t('privacy1'), t('privacy1d')], [Trash2, t('privacy2'), t('privacy2d')], [UserX, t('privacy3'), t('privacy3d')]].map(([I, h, d]: any, i) => (
              <div key={i} className="space-y-2"><I className="text-accent" /><p className="font-semibold">{h}</p><p className="text-sm text-white/80">{d}</p></div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
