// DX6b: the minion skills of a build, worked out for the Minion card on the Offence tab (approved mockup DMGEXT-C, left).
// The numbers come from minionMaths.ts; this file finds the skills and loads the saved minion files (game/minions.json, game/constants.json).
import { parseMinionData, parseConstants } from '../minionDataLib';
import type { ConstantsData, MinionData } from '../minionDataLib';
import { findSkill } from './curses';
import type { GemSet } from './gemLoader';
import { minionUse } from './minionMaths';
import type { MinionUse } from './minionMaths';
import type { Offence } from './skills';

export interface MinionFiles { minions: MinionData | null; consts: ConstantsData | null }
let files: Promise<MinionFiles> | null = null;

// Our own saved minion types and game tables, once per page load (never a third-party call). Null for a file that is missing.
export function loadMinionFiles(fetchFn: typeof fetch = fetch): Promise<MinionFiles> {
  const get = (url: string): Promise<string> => fetchFn(url, { cache: 'no-cache' }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  files ??= Promise.all([get('game/minions.json'), get('game/constants.json')]).then(([m, c]) => ({ minions: parseMinionData(m), consts: parseConstants(c) }));
  return files;
}

// Every skill gem of the build that summons a minion (the first gem of a group and its extras), once each, in the build's order.
export function minionUses(o: Offence | undefined, set: GemSet | null | undefined, minions: MinionData | null, consts: ConstantsData | null): MinionUse[] {
  if (!o || !set) return [];
  const out: MinionUse[] = [];
  for (const g of o.groups) {
    if (!g.enabled || g.source || !(o.weaponSet === 1 ? g.set1 : g.set2)) continue;
    const list = [{ name: g.name, level: g.level, gemId: g.gemId }, ...(g.extras ?? [])];
    for (const x of list) {
      const f = findSkill(set, x.gemId, x.name);
      if (f?.sk.minions?.length && !out.some((u) => u.skill === f.sk.name)) out.push(minionUse(f.sk, x.level, minions, consts));
    }
  }
  return out;
}
