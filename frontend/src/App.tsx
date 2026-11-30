import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, HashRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import Home from './pages/Home';
import { DEFAULT_CONFIG, fetchConfig, type SiteConfig } from './lib/config';
import { useApp } from './i18n';

const ToolPage = lazy(() => import('./pages/ToolPage'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const Admin = lazy(() => import('./pages/admin/Admin'));
const SP = () => import('./pages/StaticPages');
const About = lazy(() => SP().then((m) => ({ default: m.About }))), Contact = lazy(() => SP().then((m) => ({ default: m.Contact })));
const Privacy = lazy(() => SP().then((m) => ({ default: m.Privacy }))), Terms = lazy(() => SP().then((m) => ({ default: m.Terms })));

function ScrollTop() { const { pathname, hash } = useLocation(); useEffect(() => { if (hash) document.getElementById(hash.slice(1))?.scrollIntoView(); else window.scrollTo(0, 0); }, [pathname, hash]); return null; }

// Electron loads from file:// so it uses hash routing; web uses clean URLs for SEO.
const Router = location.protocol === 'file:' ? HashRouter : BrowserRouter;

export default function App() {
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_CONFIG);
  const { setLang } = useApp();
  useEffect(() => { fetchConfig().then((c) => { setConfig(c); if (!localStorage.getItem('gpt.lang')) setLang(c.defaultLang); }); }, []);
  return (
    <Router>
      <ScrollTop />
      <Layout config={config}>
        <Suspense fallback={<div className="p-10 text-center text-slate-500">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home config={config} />} />
            <Route path="/tools/:id" element={<ToolPage config={config} />} />
            <Route path="/category/:id" element={<CategoryPage config={config} />} />
            <Route path="/about" element={<About config={config} />} />
            <Route path="/contact" element={<Contact config={config} />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<div className="p-10 text-center">Page not found.</div>} />
          </Routes>
        </Suspense>
      </Layout>
    </Router>
  );
}
