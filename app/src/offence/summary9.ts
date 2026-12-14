// O9: the Main skill card when Path of Building exported 0 DPS. If the app can work the skill out itself (the same skill and the same
// numbers as the damage cards below it), the card shows that estimate with its source; if not, it says why. Plain data; OffenceView.tsx draws it.
import type { MechanicsPack } from '../defence/types';
import type { SkillData } from '../skillDataLib';
import type { AltItem } from './altView';
import { attackView } from './attackView';
import { critBonusOf } from './crit';
import type { OffHand } from './dualWield';
import { armourKOf, makeBasis } from './enemyPick';
import type { EnemyPick } from './enemyPick';
import type { GemSet } from './gemLoader';
import { pickPool } from './modPool';
import type { ModPool } from './modPool';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { DEFAULT_PACK, evaluate } from './useModel';
import { fmt } from './view';
import type { MainView, Tile } from './view';
import type { WeaponStats } from './weapon';

export interface AppSummary { status: 'app' | 'none'; skill: string; level: number; supports: string[]; tiles: Tile[]; note: string; maths: string[]; reason: string }
export interface SummaryIn {
  offence: Offence | undefined; set: GemSet | null | undefined; pool: ModPool; ws: WeaponStats | null; cls: string | null; off?: OffHand | null;
  skills: SkillData | null; level?: number; tables?: Record<string, number[]> | null; pack: MechanicsPack | null; pick?: EnemyPick; ticked?: string[]; manual?: boolean;
}

const none = (reason: string): AppSummary => ({ status: 'none', skill: '', level: 0, supports: [], tiles: [], note: '', maths: [], reason });
const big = (v: number): string => fmt(v, v >= 100 ? 0 : 1);

// Null when Path of Building worked the skill out (the card stays as it was); otherwise the app's own Hit, Rate and DPS, or the reason it has none.
export function appSummary(main: MainView, i: SummaryIn): AppSummary | null {
  if ((main.status !== 'not-worked-out' && !i.manual) || !i.offence) return null;
  if (!i.set || !i.set.gems || !i.set.skills) return none('POE2APP could not work this skill out either: the gem and skill data is not loaded.');
  const use = damageUse(i.offence, i.set).use;
  const skill = use.skill;
  if (!skill || (use.status !== 'ok' && use.status !== 'attack')) return none('POE2APP could not work this skill out either: the gem data has no skill called ' + (use.name || main.name) + '.');
  const same = use.name === main.name;
  const supports = use.supports.map((s) => s.support.name);
  const head = (i.manual ? 'You picked ' + main.name + ' in the app' : 'Path of Building exported 0 DPS for ' + main.name) + ", so these numbers are POE2APP's own estimate for " + use.name + (same ? '' : ', the first damage skill the app can work out') + ' (level ' + use.level + ').';
  let tiles: Tile[];
  let maths: string[];
  let counted: string;
  if (use.status === 'attack') {
    const b = makeBasis({ o: i.offence, set: i.set, pool: i.pool, ticked: i.ticked, pick: i.pick, level: i.level, tables: i.tables, armourK: armourKOf(i.pack), weapon: i.ws?.damage });
    const a = attackView(use, b, { skills: i.skills, ws: i.ws, cls: i.cls, critBonus: critBonusOf(i.pack), off: i.off }, 'one');
    if (!a) return none('POE2APP could not work ' + use.name + ' out either: it is a weapon attack and needs your weapon and its skill data (see the Weapon card).');
    if (!(a.result.perSecond.one > 0)) return none('POE2APP could not work ' + use.name + ' out either: it has no hit damage the app knows.');
    tiles = [
      { label: 'Hit (average)', value: a.tiles[0].value, sub: a.tiles[0].sub },
      { label: 'Rate', value: a.tiles[1].value, sub: 'uses a second' },
      { label: 'DPS', value: a.tiles[2].value, sub: 'one enemy, before the enemy takes its share' },
    ];
    maths = a.maths;
    counted = 'Counted: the weapon hit, its supports, passive tree and gear lines that apply. Not counted: ' + (a.notCounted || 'nothing more the app knows of') + '.';
  } else {
    const r = evaluate({ skill, level: use.level, supports: use.supports, pool: pickPool(i.pool.lines, skill.types, 'spell', i.ticked ?? []) }, { pack: DEFAULT_PACK, allProjectilesHit: false, critBase: critBonusOf(i.pack) }, i.set.rules);
    const cr = r.crit; // H2-2: spell crit
    if (!(r.perSecond.one > 0)) return none('POE2APP could not work ' + use.name + ' out either: it has no hit damage the app knows (a buff, a trigger or damage over time only).');
    tiles = [
      { label: 'Hit (average)', value: big(r.perHit), sub: 'with supports, passive tree and gear' },
      { label: 'Rate', value: fmt(r.usesPerSecond, 2), sub: 'casts a second' },
      { label: 'DPS', value: big(r.perSecond.one), sub: !cr ? 'one enemy, before critical hits' : cr.never ? 'one enemy, cannot crit' : 'one enemy, with ' + fmt(cr.chance, 2) + '% crits' },
    ];
    maths = ['Hit: ' + big(r.perHit) + ' average', 'Rate: ' + fmt(r.usesPerSecond, 2) + ' a second', 'DPS: ' + big(r.perHit) + ' x ' + fmt(r.hitsPerUse.one) + ' hits x ' + fmt(r.usesPerSecond, 2) + ' a second = ' + big(r.perSecond.one), ...(cr ? ['Crit: ' + fmt(cr.chance, 2) + '% chance x ' + fmt(cr.bonus) + '% bonus, average x ' + fmt(cr.effect, 3)] : [])];
    counted = 'Counted: the gem at its level, its supports, passive tree and gear lines that apply' + (cr ? ', and critical hits' : '') + '. Not counted: ' + (cr ? '' : 'critical hits, ') + 'conditions you have not ticked, and the enemy.';
  }
  return { status: 'app', skill: use.name, level: use.level, supports, tiles, maths, reason: '', note: head + ' ' + counted + ' Path of Building has not checked them; the cards below show how they are made.' };
}

// KI1: a main skill picked in the app (SK1b) shows these full numbers (passive tree, gear, off hand), not skill and weapon only.
export function asAltItem(a: AltItem, s: AppSummary | null): AltItem {
  if (!s || s.status !== 'app') return a;
  return { ...a, tiles: s.tiles, note: s.note, maths: s.maths, notCounted: '' };
}
