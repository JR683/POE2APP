import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import releaseAssets from './vite-plugin-release.ts';
// ICONS1: the saved icons (data/icons/items) are committed and ship in every build, CI included: the public folder copy puts them into dist.

// The app asks for the icon index only when the saved icons are in the checkout (index.json exists); otherwise there is no request at all.
const localIcons = existsSync(fileURLToPath(new URL('../data/icons/items/index.json', import.meta.url)));

export default defineConfig({
  plugins: [react(), releaseAssets()],
  define: { __POE2APP_ICONS__: JSON.stringify(localIcons) },
  base: './',
  publicDir: '../data',
  server: { fs: { allow: ['..'] } },
  test: { include: ['src/**/*.test.ts'], css: { include: [/styles\.css/] } },
});
