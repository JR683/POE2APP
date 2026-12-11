import type { Plugin } from 'vite';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pkg from './package.json' with { type: 'json' };
// ICONS1: nothing is imported from iconsLib here any more: the saved icons are never kept out of a build.

function serviceWorker(version: string, files: string[]): string {
  return `const CACHE = 'poe2app-' + ${JSON.stringify(version)};
const FILES = ${JSON.stringify(files)};
const ICONS = 'poe2app-icons';
function iconResponse(request, fresh) {
  return caches.open(ICONS).then((cache) => cache.match(request).then((hit) => (hit && !fresh ? hit : fetch(request).then((response) => { if (response.ok) cache.put(request, response.clone()); return response; }).catch(() => hit || Response.error()))));
}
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
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('poe2app-') && k !== CACHE && k !== ICONS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return;
  if (url.pathname.includes('/prices/') || url.pathname.includes('/game/') || url.pathname.includes('/patch/') || url.pathname.includes('/gems/') || url.pathname.includes('/mechanics/')) return;
  const isIndex = url.pathname.endsWith('/icons/items/index.json');
  if (isIndex || (url.pathname.includes('/icons/items/') && url.pathname.endsWith('.webp'))) {
    event.respondWith(iconResponse(request, isIndex));
    return;
  }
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
    // ICONS1: the saved item icons (data/icons/items) are committed, and the public folder copy puts them into every build, CI included.
    // This hook only checks that the copy happened: a build with icons in the checkout but none in dist stops here.
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const src = fileURLToPath(new URL('../data/icons/items', import.meta.url));
      const dst = `${outDir}/icons/items`;
      if (existsSync(src) && !existsSync(dst + '/index.json')) throw new Error('release-assets: data/icons/items is in the checkout but did not reach the build');
      // The pictures are not in the precache list above: the service worker keeps each one the first time it is shown.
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
