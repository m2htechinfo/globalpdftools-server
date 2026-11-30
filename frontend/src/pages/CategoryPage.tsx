import { useParams, Link } from 'react-router-dom';
import { CATEGORIES, TOOLS } from '../data/tools';
import { useApp } from '../i18n';
import { Grid } from './Home';
import type { SiteConfig } from '../lib/config';
import { useSeo } from '../lib/seo';

export default function CategoryPage({ config }: { config: SiteConfig }) {
  const { id } = useParams(); const { lang } = useApp();
  const c = CATEGORIES.find((x) => x.id === id);
  useSeo(c ? `${c.en} Tools – Global PDF Tools` : 'Not found', c ? `Free ${c.en.toLowerCase()} tools. Private, no sign-up.` : '');
  if (!c) return <p className="p-10 text-center">Not found. <Link to="/" className="text-brand">Home</Link></p>;
  return <div className="max-w-7xl mx-auto px-4 py-10 space-y-6"><h1 className="text-3xl font-extrabold">{lang === 'hi' ? c.hi : c.en}</h1><Grid tools={TOOLS.filter((x) => x.category === c.id && !config.disabledTools.includes(x.id))} /></div>;
}
