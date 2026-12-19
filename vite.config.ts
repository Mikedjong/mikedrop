import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

// Content Security Policy: alleen bij de build, want de ontwikkelserver
// gebruikt inline scripts. Firebase (meespelen op eigen telefoon) alleen als het
// is ingesteld: de anonieme login en precies de eigen database.
function maakCsp(firebaseDb: string) {
  const firebase = /^https:\/\/[a-z0-9.-]+$/i.test(firebaseDb)
    ? ` https://identitytoolkit.googleapis.com https://securetoken.googleapis.com ${firebaseDb}`
    : '';
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data: https://i.scdn.co",
    `connect-src 'self' https://api.spotify.com https://accounts.spotify.com https://musicbrainz.org${firebase}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "form-action 'none'",
    // Trusted Types: geen tekst als HTML/script in de pagina; alleen onze eigen
    // policy voor het registreren van de service worker (src/serviceWorker.ts).
    "require-trusted-types-for 'script'",
    'trusted-types mikester-sw',
  ].join('; ');
}

function cspPlugin(csp: string): Plugin {
  return {
    name: 'mikester-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<head>',
        `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      );
    },
  };
}

// GitHub Pages kent geen app-routes. Daarom maken we een echte callback/index.html
// (voor de Spotify-login), tv/index.html (het vaste adres voor de tv) en een
// 404.html als terugval.
function pagesRoutesPlugin(): Plugin {
  let outDir = 'dist';
  return {
    name: 'mikester-pages-routes',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const index = resolve(outDir, 'index.html');
      for (const map of ['callback', 'tv']) {
        mkdirSync(resolve(outDir, map), { recursive: true });
        copyFileSync(index, resolve(outDir, map, 'index.html'));
      }
      copyFileSync(index, resolve(outDir, '404.html'));
    },
  };
}

export default defineConfig(({ command, isPreview, mode }) => ({
  // Op GitHub Pages draait de app onder /mikedrop/, lokaal gewoon onder /.
  // Lokaal ontwikkelen op /, de gebouwde versie (en ite preview) op /mikedrop/.
  base: command === 'build' || isPreview ? '/mikedrop/' : '/',
  build: {
    // Tv-browsers van 2023 zijn Chromium 94: nesting en moderne media queries omzetten.
    target: ['chrome94', 'edge111', 'firefox114', 'safari16.4'],
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  plugins: [
    react(),
    cspPlugin(maakCsp((loadEnv(mode, process.cwd(), 'VITE_').VITE_FIREBASE_DATABASE_URL ?? '').trim().replace(/\/+$/, ''))),
    pagesRoutesPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      // We registreren zelf (via een Trusted Types-policy), zie src/serviceWorker.ts.
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Mike Drop',
        short_name: 'Mike Drop',
        description: 'Muziekspel met je eigen Spotify-playlists',
        lang: 'nl',
        theme_color: '#0D0B1A',
        background_color: '#0D0B1A',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // De PDF-maker is groot en alleen nodig bij "PDF maken": niet vooraf opslaan.
        globIgnores: ['**/pdf-*.js'],
        navigateFallback: 'index.html',
        // Een nieuwe versie meteen actief maken, ook als de app nog openstaat (laptop,
        // app op de achtergrond). Anders wacht hij tot alle vensters dicht zijn.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
}));
