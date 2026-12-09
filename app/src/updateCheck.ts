export function parseVersion(text: string): string | null {
  try {
    const data: unknown = JSON.parse(text);
    if (data && typeof data === 'object' && 'version' in data) {
      const value = (data as { version: unknown }).version;
      if (typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value)) return value;
    }
  } catch {
    // not JSON (for example the dev server answering with a page): no version
  }
  return null;
}

export function isNewerVersion(latest: string, current: string): boolean {
  const pattern = /^\d+\.\d+\.\d+$/;
  if (!pattern.test(latest) || !pattern.test(current)) return false;
  const a = latest.split('.').map(Number);
  const b = current.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

export async function fetchLatestVersion(fetchFn: typeof fetch = fetch, url = 'version.json'): Promise<string | null> {
  try {
    const response = await fetchFn(`${url}?ts=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return null;
    return parseVersion(await response.text());
  } catch {
    return null;
  }
}
