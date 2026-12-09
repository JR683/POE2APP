import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import releaseAssets from './vite-plugin-release.ts';

export default defineConfig({
  plugins: [react(), releaseAssets()],
  base: './',
  publicDir: '../data',
  server: { fs: { allow: ['..'] } },
  test: { include: ['src/**/*.test.ts'], css: { include: [/styles\.css/] } },
});
