// O5b: what the Offence tab shows when Path of Building exported 0 DPS for the main skill (for example a triggered skill): the other
// weapon attacks of the build, worked out here (skillMaths.ts), as plain data. Nothing is worked out in the screen file.
import type { MechanicsPack } from '../defence/types';
import { CONF_LABEL } from '../defenceUi';
import type { GameIndex, ItemBase } from '../gameDataLib';
import type { SkillData } from '../skillDataLib';
import { weaponBaseOf } from './bases';
import { altSkills } from './skillMaths';
import type { Offence } from './skills';
import { fmt } from './view';
import type { MainView, Tile } from './view';
import { WEAPON_DMG, weaponStats } from './weapon';

export interface AltItem { name: string; sub: string; chip: string; tiles: Tile[]; note: string; maths: string[]; notCounted: string }
export interface AltView { status: 'none' | 'offer' | 'no-weapon' | 'no-skill-data' | 'no-match'; reason: string | null; items: AltItem[] }

const none = (status: AltView['status'], reason: string | null = null): AltView => ({ status, reason, items: [] });
const big = (n: number): string => fmt(n, n >= 100 ? 0 : 1);
const tidy = (n: number): string => String(Number(n.toPrecision(10)));
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);

export function buildAltView(main: MainView, c: { offence?: Offence } | null, bases: ItemBase[], index: GameIndex | null, pack: MechanicsPack | null, skills: SkillData | null, patch?: string): AltView {
  const o = c?.offence;
  if (main.status !== 'not-worked-out' || !o) return none('none');
  const w = o.weapon;
  const base = w ? weaponBaseOf(bases, w.base) : null;
  const ws = w && base && pack && index?.counts.weapons ? weaponStats(w, base, pack, patch) : null;
  if (!w || !ws) return none('no-weapon', 'The weapon numbers could not be worked out (see the Weapon card), so no skill can be worked out on it.');
  if (!skills || skills.skills.length === 0) return none('no-skill-data', 'Skill data has not been imported yet. It refreshes by itself every hour; to refresh it now run node scripts\\fetch-game-data.mjs in the app folder.');
  const list = altSkills(o, skills, bases.find((b) => b.name === w.base)?.itemClass ?? null, ws);
  if (list.length === 0) return none('no-match', `None of your other skills is a weapon attack the app can work out with ${w.base} yet. Spells, minions and skills with their own attack time are not covered.`);
  const items = list.map(({ supports, hit: h }): AltItem => {
    const limited = h.cooldown > 0 && h.rate < h.freeRate;
    const speed = `${h.speedMult < 0 ? '−' : '+'} ${tidy(Math.abs(h.speedMult))}%`;
    const maths = [
      ...WEAPON_DMG.filter((t) => h.ranges[t]).map((t) => `${cap(t)}: ${fmt(ws.damage[t]!.min)}–${fmt(ws.damage[t]!.max)} on the weapon × ${fmt(h.mult, 2)} = ${fmt(h.ranges[t]!.min)}–${fmt(h.ranges[t]!.max)}`),
      `Average hit: ${fmt(h.avgHit, 1)}`,
      `Uses a second: ${fmt(ws.attackRate, 2)} attacks a second × (1 ${speed}) = ${fmt(h.freeRate, 2)}`,
      ...(limited ? [`Cooldown: ${tidy(h.cooldown)} s allows ${fmt(h.rate, 3)} uses a second, which is less, so that is used`] : []),
      `DPS: ${fmt(h.avgHit, 1)} × ${fmt(h.rate, limited ? 3 : 2)} = ${fmt(h.dps, 1)}`,
    ];
    return {
      name: h.name, chip: CONF_LABEL.unverified, maths, notCounted: supports.length ? `Supports not counted: ${supports.join(', ')}.` : 'No supports.',
      sub: `Level ${h.level}${h.part !== h.name ? ` · ${h.part}` : ''} · ${w.name}`,
      tiles: [
        { label: 'Hit (average)', value: big(h.avgHit), sub: `${fmt(h.mult, 2)} × your weapon's hit` },
        { label: 'Uses a second', value: fmt(h.rate, 2), sub: limited ? `one every ${tidy(h.cooldown)} s (cooldown)` : `${fmt(ws.attackRate, 2)} × (1 ${speed})` },
        { label: 'DPS', value: big(h.dps), sub: 'skill and weapon only' },
      ],
      note: `Worked out here from the skill's damage at its gem level and your weapon. The passive tree, gear bonuses, critical hits and the enemy are not counted, and Path of Building has not checked this, so the real number is usually higher.`,
    };
  });
  return { status: 'offer', reason: null, items };
}
