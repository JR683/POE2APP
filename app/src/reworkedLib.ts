// The uniques that a patch reworked (and renamed). The list comes from the official patch notes, built by a script,
// and is published as patch/reworked-uniques.json with its own patch number and source. Nothing here names a patch.
export interface ReworkedList {
  patch: string;
  source: string;
  names: string[];
  renamed: Record<string, string>; // old name -> new name
}

export interface ReworkedHit {
  patch: string;
  oldName: string | null; // the item shows the new name; this is what it was called before
  newName: string | null; // the item shows the old name; this is what it is called now
}

export function parseReworked(text: string): ReworkedList | null {
  try {
    const o = JSON.parse(text) as Partial<ReworkedList> | null;
    if (!o || typeof o.patch !== 'string' || !Array.isArray(o.names)) return null;
    const names = o.names.filter((n): n is string => typeof n === 'string' && n !== '');
    const renamed: Record<string, string> = {};
    for (const [k, v] of Object.entries(o.renamed ?? {})) if (typeof v === 'string' && v !== '') renamed[k] = v;
    return { patch: o.patch, source: typeof o.source === 'string' ? o.source : '', names, renamed };
  } catch {
    return null;
  }
}

// Matches the old name or the new name of a renamed unique.
export function reworkedHit(list: ReworkedList | null, name: string): ReworkedHit | null {
  if (!list || !name) return null;
  const was = Object.keys(list.renamed).find((k) => list.renamed[k] === name);
  if (was) return { patch: list.patch, oldName: was, newName: null };
  if (list.names.includes(name)) return { patch: list.patch, oldName: null, newName: list.renamed[name] ?? null };
  return null;
}

export function reworkedText(h: ReworkedHit): { lead: string; rest: string } {
  const renamed = h.oldName || h.newName;
  const name = h.oldName ? `It was called ${h.oldName}.` : h.newName ? `It is now called ${h.newName}.` : '';
  const tail = 'The patch notes say this unique was changed. A copy made before the change may have older rolls or text, so check your copy on the trade site.';
  return { lead: renamed ? `Reworked and renamed in patch ${h.patch}.` : `Reworked in patch ${h.patch}.`, rest: [name, tail].filter(Boolean).join(' ') };
}

export async function loadReworked(fetchFn: typeof fetch = fetch): Promise<ReworkedList | null> {
  try {
    const res = await fetchFn(`patch/reworked-uniques.json?ts=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? parseReworked(await res.text()) : null;
  } catch {
    return null;
  }
}
