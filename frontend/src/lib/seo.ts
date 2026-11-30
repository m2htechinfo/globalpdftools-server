import { useEffect } from 'react';
export function useSeo(title: string, description: string) {
  useEffect(() => {
    document.title = title;
    const set = (sel: string, attr: string, val: string) => { let m = document.querySelector(sel) as HTMLMetaElement | null; if (!m) { m = document.createElement('meta'); const [k, v] = attr.split('='); m.setAttribute(k, v); document.head.appendChild(m); } m.content = val; };
    set('meta[name="description"]', 'name=description', description);
    set('meta[property="og:title"]', 'property=og:title', title);
    set('meta[property="og:description"]', 'property=og:description', description);
    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link); }
    link.href = location.origin + location.pathname;
  }, [title, description]);
}
