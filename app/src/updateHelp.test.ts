import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PUBLISHED_BASE } from './priceSyncLib';

async function settings(href: string | null): Promise<string> {
  vi.resetModules();
  if (href) vi.stubGlobal('location', { href });
  const { default: DataSettings } = await import('./DataSettings');
  return renderToStaticMarkup(createElement(DataSettings));
}
afterEach(() => vi.unstubAllGlobals());

describe('Settings, Data and updates: how to update', () => {
  it('keeps the update steps for a local run', async () => {
    const html = await settings(null);
    for (const s of ['How to update the app', 'update.cmd', 'npm.cmd run preview', 'A browser cannot update itself']) expect(html).toContain(s);
    expect(html).not.toContain('Updates install automatically');
  });
  it('replaces them with one line on the live site or the installed app', async () => {
    const html = await settings(PUBLISHED_BASE);
    expect(html).toContain('Updates install automatically: the app checks for a new version when it opens.');
    for (const s of ['How to update the app', 'update.cmd', 'npm.cmd run preview', 'cannot update itself']) expect(html).not.toContain(s);
  });
});
