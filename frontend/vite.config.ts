import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/',
  plugins: [
    react(),
    {
      // Allow the configured API origin (if remote) in the Content-Security-Policy.
      name: 'csp-api-origin',
      transformIndexHtml(html: string) {
        const api = process.env.VITE_API_BASE || '';
        const origin = /^https:\/\//.test(api) ? new URL(api).origin : '';
        return origin ? html.replace("connect-src 'self'", `connect-src 'self' ${origin}`) : html;
      }
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.svg', 'robots.txt'],
      manifest: {
        name: 'Global PDF Tools',
        short_name: 'Global PDF',
        description: 'Free PDF & document tools by Global Online Center & CSC',
        theme_color: '#1455A0',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Only app shell assets are precached. User files never touch the cache:
        // they are read with FileReader in memory and never fetched over the network.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mjs}'],
        globIgnores: ['tesseract/**', 'tessdata/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/api\//],
        // OCR engine & language models are static app assets: cached on first use so OCR then works offline.
        // No runtime rule matches user content; uploads/blobs are never cached.
        runtimeCaching: [{
          urlPattern: ({ url }) => url.origin === self.location.origin && /^\/(tesseract|tessdata)\//.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'ocr-assets', expiration: { maxEntries: 20 } }
        }]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          pdflib: ['pdf-lib'],
          pdfjs: ['pdfjs-dist'],
          react: ['react', 'react-dom', 'react-router-dom']
        }
      }
    }
  },
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] }
});
