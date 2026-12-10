import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import releaseAssets from './vite-plugin-release.ts';
import { iconsAllowed } from './src/iconsLib.ts';

// IC1: the app asks for the icon index only when the saved icons are on this PC and this is not a CI build.
const localIcons = iconsAllowed(process.env) && existsSync(fileURLToPath(new URL('../data/icons/items/index.json', import.meta.url)));

export default defineConfig({
  plugins: [react(), releaseAssets()],
  define: { __POE2APP_ICONS__: JSON.stringify(localIcons) },
  base: './',
  publicDir: '../data',
  server: { fs: { allow: ['..'] } },
  test: { include: ['src/**/*.test.ts'], css: { include: [/styles\.css/] } },
});
