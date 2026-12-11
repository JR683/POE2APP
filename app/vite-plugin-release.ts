import type { Plugin } from 'vite';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pkg from './package.json' with { type: 'json' };
import { iconsAllowed } from './src/iconsLib.ts';

function serviceWorker(version: string, files: string[]): string {
  return `const CACHE = 'poe2app-' + ${JSON.stringify(version)};
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new URL(f, self.registration.scope).href)))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('poe2app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return;
  if (url.pathname.endsWith('/icons/items/index.json') || url.pathname.includes('/prices/') || url.pathname.includes('/game/') || url.pathname.includes('/patch/') || url.pathname.includes('/gems/') || url.pathname.includes('/mechanics/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(new URL('index.html', self.registration.scope).href)),
    );
    return;
  }
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        }),
    ),
  );
});
`;
}

export default function releaseAssets(): Plugin {
  let outDir = '';
  return {
    name: 'release-assets',
    apply: 'build',
    // IC1: saved item icons go into the build only on Jerry's own PC. A CI build (GITHUB_ACTIONS or CI set) leaves them out, even if the folder exists,
    // and removes any copy that the public folder put there.
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const src = fileURLToPath(new URL('../data/icons/items', import.meta.url));
      const dst = `${outDir}/icons/items`;
      if (!iconsAllowed(process.env)) rmSync(dst, { recursive: true, force: true });
      else if (existsSync(src)) cpSync(src, dst, { recursive: true });
    },
    generateBundle(_options, bundle) {
      const files = Array.from(new Set(['index.html', 'manifest.webmanifest', 'favicon.ico', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png', ...Object.keys(bundle)]));
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ version: pkg.version, builtAt: new Date().toISOString() }, null, 2) + '\n',
      });
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorker(pkg.version, files) });
    },
  };
}
