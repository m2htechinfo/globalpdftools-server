import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, ShieldCheck, Server, Sparkles } from 'lucide-react';
import { toolById, TOOLS, CATEGORIES } from '../data/tools';
import { useApp } from '../i18n';
import Icon from '../components/Icon';
import { ToolRenderer } from '../tools/registry';
import { pushRecent, trackUsage, type SiteConfig } from '../lib/config';
import { useSeo } from '../lib/seo';
import { Grid } from './Home';

export default function ToolPage({ config }: { config: SiteConfig }) {
  const { id = '' } = useParams(); const tool = toolById(id); const { lang, t } = useApp();
  useSeo(tool ? `${tool.en[0]} – Free Online | Global PDF Tools` : 'Tool not found', tool ? `${tool.en[1]} Free, no sign-up, private.` : '');
  useEffect(() => { if (tool) { pushRecent(tool.id); trackUsage(tool.id); } }, [tool?.id]);
  if (!tool) return <div className="max-w-3xl mx-auto p-10 text-center"><h1 className="text-2xl font-bold">{t('notFound')}</h1><Link to="/" className="text-brand">{t('home')}</Link></div>;
  const cat = CATEGORIES.find((c) => c.id === tool.category)!;
  const disabled = config.disabledTools.includes(tool.id);
  const related = TOOLS.filter((x) => x.category === tool.category && x.id !== tool.id && !config.disabledTools.includes(x.id)).slice(0, 4);
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500 flex items-center gap-1"><Link to="/" className="hover:text-brand">{t('home')}</Link><ChevronRight size={14} /><Link to={`/category/${cat.id}`} className="hover:text-brand">{lang === 'hi' ? cat.hi : cat.en}</Link><ChevronRight size={14} /><span>{lang === 'hi' ? tool.hi[0] : tool.en[0]}</span></nav>
      <header className="flex items-start gap-4">
        <span className="grid place-items-center w-14 h-14 rounded-2xl text-white bg-gradient-to-br from-brand to-violet shrink-0"><Icon name={tool.icon} size={28} /></span>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{lang === 'hi' ? tool.hi[0] : tool.en[0]}</h1>
          <p className="text-slate-600 dark:text-slate-300 mt-1">{lang === 'hi' ? tool.hi[1] : tool.en[1]}</p>
          <p className="mt-2 text-xs inline-flex items-center gap-1 text-slate-500">
            {tool.status === 'browser' ? <><ShieldCheck size={14} className="text-emerald-600" />{t('onDevice')}</> : tool.status === 'server' ? <><Server size={14} className="text-sky-600" />{t('needsServer')}</> : <><Sparkles size={14} className="text-violet" />{t('aiOptional')}</>}
          </p>
        </div>
      </header>
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 sm:p-8 shadow-card">
        {disabled ? <p className="text-amber-700">{t('toolDisabled')}</p> : <ToolRenderer tool={tool} config={config} />}
      </section>
      {related.length > 0 && <section><h2 className="font-bold mb-3">More {lang === 'hi' ? cat.hi : cat.en}</h2><Grid tools={related} /></section>}
    </div>
  );
}
