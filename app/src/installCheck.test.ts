import { describe, expect, it } from 'vitest';
import html from '../index.html?raw';
import manifest from '../../data/manifest.webmanifest?raw';
import sw from '../vite-plugin-release.ts?raw';

describe('installable app', () => {
  it('links the manifest, the favicon and the apple touch icon with relative paths', () => {
    for (const s of ['rel="manifest" href="./manifest.webmanifest"', 'href="./favicon.ico"', 'rel="apple-touch-icon" href="./icons/apple-touch-icon.png"', 'name="theme-color"']) expect(html).toContain(s);
  });
  it('has a manifest with 192 and 512 icons, a maskable icon and a start_url and scope for the subpath', () => {
    const m = JSON.parse(manifest);
    expect([m.start_url, m.scope, m.display]).toEqual(['./', './', 'standalone']);
    expect(m.icons.map((i: { sizes: string; purpose: string }) => `${i.sizes} ${i.purpose}`)).toEqual(['192x192 any', '512x512 any', '512x512 maskable']);
  });
  it('precaches the manifest, the favicon and the icons', () => {
    expect(sw).toContain("'manifest.webmanifest', 'favicon.ico', 'icons/icon-192.png'");
  });
});
