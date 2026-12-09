import { describe, expect, it } from 'vitest';
import { fetchLatestVersion, isNewerVersion, parseVersion } from './updateCheck';

function fakeFetch(ok: boolean, body: string): typeof fetch {
  return (async () => ({ ok, text: async () => body })) as unknown as typeof fetch;
}

describe('isNewerVersion', () => {
  it('compares numbers, not text', () => {
    expect(isNewerVersion('0.2.0', '0.1.0')).toBe(true);
    expect(isNewerVersion('0.10.0', '0.9.0')).toBe(true);
    expect(isNewerVersion('1.0.0', '0.99.99')).toBe(true);
  });

  it('is false for the same, older or invalid versions', () => {
    expect(isNewerVersion('0.1.0', '0.1.0')).toBe(false);
    expect(isNewerVersion('0.1.0', '0.2.0')).toBe(false);
    expect(isNewerVersion('abc', '0.1.0')).toBe(false);
    expect(isNewerVersion('0.2.0', '')).toBe(false);
  });
});

describe('parseVersion', () => {
  it('reads version.json text', () => {
    expect(parseVersion('{"version":"0.3.0","builtAt":"x"}')).toBe('0.3.0');
  });

  it('returns null for pages, bad JSON or a bad version', () => {
    expect(parseVersion('<!doctype html>')).toBeNull();
    expect(parseVersion('{"version":"next"}')).toBeNull();
    expect(parseVersion('{}')).toBeNull();
  });
});

describe('fetchLatestVersion', () => {
  it('returns the version from a good answer', async () => {
    expect(await fetchLatestVersion(fakeFetch(true, '{"version":"0.4.1"}'))).toBe('0.4.1');
  });

  it('returns null when the answer is not ok or the request fails', async () => {
    expect(await fetchLatestVersion(fakeFetch(false, '{"version":"0.4.1"}'))).toBeNull();
    const failing = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await fetchLatestVersion(failing)).toBeNull();
  });
});
