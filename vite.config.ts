import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import type { Plugin, ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

// Local development only: the app calls /api (see src/config.ts). Here /api is
// forwarded to the local API (`npm run server`, port 3001), which runs the same
// handler as the functions in api/ that answer on Vercel.
const apiProxy: Record<string, ProxyOptions> = {
  '/api': {
    target: 'http://localhost:3001',
    changeOrigin: true,
  },
};

/** The headers vercel.json sets for one `source` pattern, as a name → value map. */
function vercelHeaders(source: string): Record<string, string> {
  const config = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')) as {
    headers?: { source: string; headers: { key: string; value: string }[] }[];
  };
  const rule = config.headers?.find((entry) => entry.source === source);
  return Object.fromEntries((rule?.headers ?? []).map(({ key, value }) => [key, value]));
}

/**
 * Production address of the site, without a trailing slash: SITE_URL if set,
 * else the one Vercel gives the build. Empty for a local build.
 */
function siteUrl(): string {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return (process.env.SITE_URL || (vercel ? `https://${vercel}` : '')).replace(/\/+$/, '');
}

/** Public pages listed in sitemap.xml; everything under /app needs a login. */
const PUBLIC_PAGES = ['/', '/login', '/signup'];

/**
 * Puts the site address into the link-preview tags of index.html, and writes
 * robots.txt and sitemap.xml (both need absolute addresses). Without an address
 * the preview tags use relative paths and there is no sitemap.
 */
function seoFiles(): Plugin {
  const url = siteUrl();
  return {
    name: 'seo-files',
    transformIndexHtml(html) {
      const withUrl = url ? html : html.replace(/^\s*<meta property="og:url"[^>]*>\r?\n/m, '');
      return withUrl.replaceAll('__SITE_URL__', url);
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', 'Disallow: /app', 'Disallow: /api/'];
      if (url) {
        robots.push('', `Sitemap: ${url}/sitemap.xml`);
        const entries = PUBLIC_PAGES.map((page) => `  <url><loc>${url}${page}</loc></url>`).join('\n');
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`,
        });
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), seoFiles()],
  build: {
    rollupOptions: {
      output: {
        // React, Redux and the router change rarely: their own chunks stay cached between releases.
        // MUI is left to Rollup, so each page loads only the components it uses.
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
          redux: ['@reduxjs/toolkit', 'react-redux'],
          router: ['react-router-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: apiProxy,
  },
  preview: {
    port: 4173,
    host: true,
    proxy: apiProxy,
    // Same security headers as on Vercel, so `npm run preview` shows what the CSP blocks.
    headers: vercelHeaders('/(.*)'),
  },
});
