// P13a: the Game Log's campaign tracker. Pure: takes what Game Log already parses and the ticked ids, returns one view for the panel and the PiP box (P13b).
import { applyEvents, emptyGlog, parseLine, xpCheck } from './gameLogLib';
import type { GlogData, LogEvent } from './gameLogLib';
import { ACTS, BUFFS, MILESTONES, ZONES, zoneKey } from './campaignData';
import type { Buff, BuffKind, IconId, Milestone, MilestoneKind } from './campaignData';

export const CAMPAIGN_KEY = 'poe2app.campaign';
export type CampaignLevelState = 'ok' | 'under' | 'over' | 'unknown';
export interface TrackItem { id: string; act: number; zone: string; title: string; icon: IconId; tooltip: string; done: boolean; auto: boolean; here: boolean }
export interface MilestoneItem extends TrackItem { kind: MilestoneKind }
export interface BuffItem extends TrackItem { kind: BuffKind; reward: string; check: boolean }
export interface Count { done: number; total: number }
export interface CampaignView {
  act: number | null; chapter: string | null; town: string | null; source: 'zone' | 'level' | null;
  zone: string | null; inTown: boolean; monsterLevel: number | null; levelSource: 'log' | 'table' | null;
  char: string; cls: string; charLevel: number | null; delta: number | null; state: CampaignLevelState; safeLo: number | null; safeHi: number | null;
  milestones: MilestoneItem[]; buffs: BuffItem[]; allMilestones: MilestoneItem[]; allBuffs: BuffItem[]; attention: TrackItem[];
  counts: { milestonesAct: Count; milestonesAll: Count; buffsAct: Count; buffsAll: Count; passivePoints: Count; spirit: Count };
  headline: string;
}
type GlogLite = Pick<GlogData, 'char' | 'cls' | 'level' | 'zone'>;

// The first act whose top level is at or above this area level; 65 and up (maps) and 0 give none.
export function actForLevel(level: number | null): number | null {
  if (!level || level > 64) return null;
  const a = ACTS.find((x) => level <= x.hi);
  return a ? a.act : null;
}
export const actInfo = (act: number | null) => ACTS.find((a) => a.act === act) ?? null;
const sum = (items: BuffItem[], re: RegExp): Count => ({ done: items.filter((b) => b.done).reduce((n, b) => n + (+(re.exec(b.reward)?.[1] ?? 0)), 0), total: items.reduce((n, b) => n + (+(re.exec(b.reward)?.[1] ?? 0)), 0) });
const count = (items: TrackItem[]): Count => ({ done: items.filter((i) => i.done).length, total: items.length });

// Saved ticks: only ids this build knows, each once, in order.
export function cleanChecked(raw: unknown): string[] {
  const known = new Set([...MILESTONES, ...BUFFS].map((x) => x.id));
  const seen = new Set<string>();
  for (const x of Array.isArray(raw) ? raw : []) if (typeof x === 'string' && known.has(x)) seen.add(x);
  return [...seen];
}
export const toggleChecked = (checked: readonly string[], id: string): string[] => (checked.includes(id) ? checked.filter((x) => x !== id) : cleanChecked([...checked, id]));

export function campaignView(g: GlogLite, checked: readonly string[], entered: readonly string[] = []): CampaignView {
  const ticked = new Set(checked);
  const visited = new Set(entered.map(zoneKey));
  const key = g.zone ? zoneKey(g.zone.name) : '';
  if (key) visited.add(key);
  const row = key ? ZONES[key] : undefined;
  const logLevel = g.zone && g.zone.level ? g.zone.level : null;
  const monsterLevel = logLevel ?? row?.level ?? null;
  const act = row ? row.act : g.zone && !g.zone.town ? actForLevel(monsterLevel) : null;
  const info = actInfo(act);
  const track = (x: Milestone | Buff, auto: boolean): TrackItem => {
    const done = ticked.has(x.id) || auto;
    return { id: x.id, act: x.act, zone: x.zone, title: x.title, icon: x.icon, tooltip: x.tooltip, done, auto: auto && !ticked.has(x.id), here: !!key && zoneKey(x.zone) === key };
  };
  const allMilestones: MilestoneItem[] = MILESTONES.map((m) => ({ ...track(m, m.kind === 'town' && visited.has(zoneKey(m.zone))), kind: m.kind }));
  const allBuffs: BuffItem[] = BUFFS.map((b) => ({ ...track(b, false), kind: b.kind, reward: b.reward, check: b.check }));
  const charLevel = g.level;
  const xp = xpCheck(charLevel, monsterLevel);
  const state: CampaignLevelState = !xp ? 'unknown' : xp.state === 'ok' ? 'ok' : xp.state === 'high' ? 'under' : 'over';
  const milestones = allMilestones.filter((m) => m.act === act);
  const buffs = allBuffs.filter((b) => b.act === act);
  const attention = [...allMilestones, ...allBuffs].filter((x) => x.here && !x.done);
  const where = g.zone ? g.zone.name + (monsterLevel ? ', area level ' + monsterLevel : '') : 'no zone yet';
  const headline = (info ? 'Act ' + info.act + ': ' + info.chapter + ' - ' : '') + where + (charLevel ? ' - you are level ' + charLevel : '');
  return {
    act, chapter: info ? info.chapter : null, town: info ? info.town : null, source: row ? 'zone' : act ? 'level' : null,
    zone: g.zone ? g.zone.name : null, inTown: !!row?.town || !!g.zone?.town, monsterLevel, levelSource: logLevel ? 'log' : monsterLevel ? 'table' : null,
    char: g.char, cls: g.cls, charLevel, delta: charLevel && monsterLevel ? charLevel - monsterLevel : null, state, safeLo: xp ? xp.lo : null, safeHi: xp ? xp.hi : null,
    milestones, buffs, allMilestones, allBuffs, attention,
    counts: { milestonesAct: count(milestones), milestonesAll: count(allMilestones), buffsAct: count(buffs), buffsAll: count(allBuffs), passivePoints: sum(allBuffs, /\+(\d+) weapon set passive/), spirit: sum(allBuffs, /\+(\d+) Spirit/) },
    headline,
  };
}

// From the tail of a Client.txt: the lines Game Log reads, applied as a seed, plus every zone entered in them.
export function viewFromLines(lines: readonly string[], checked: readonly string[]): CampaignView {
  const events = lines.map(parseLine).filter((e): e is LogEvent => e !== null);
  const entered = events.flatMap((e) => (e.kind === 'zone' ? [e.zone] : []));
  return campaignView(applyEvents(emptyGlog(), events, false).data, checked, entered);
}
