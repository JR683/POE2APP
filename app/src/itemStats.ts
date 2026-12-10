// P10e: reads the plain stat lines of an item (pasted text or the lines Path of Building kept) into sums, so two items can be compared.
// Pure text work: nothing is fetched or read from the game. A line it does not know goes to "other", never guessed.
export interface ItemSums {
  life: number; mana: number; energyShield: number; spirit: number; str: number; dex: number; int: number;
  fire: number; cold: number; lightning: number; chaos: number; movement: number;
  maxFire: number; maxCold: number; maxLightning: number; maxChaos: number;
}
export const SUM_LABELS: Record<keyof ItemSums, string> = {
  life: 'Maximum life', mana: 'Maximum mana', energyShield: 'Maximum energy shield', spirit: 'Spirit', str: 'Strength', dex: 'Dexterity', int: 'Intelligence',
  fire: 'Fire resistance', cold: 'Cold resistance', lightning: 'Lightning resistance', chaos: 'Chaos resistance', movement: 'Movement speed',
  maxFire: 'Maximum fire resistance', maxCold: 'Maximum cold resistance', maxLightning: 'Maximum lightning resistance', maxChaos: 'Maximum chaos resistance',
};
const KEYS = Object.keys(SUM_LABELS) as (keyof ItemSums)[];
const N = '([+-]?\\d+(?:\\.\\d+)?)';
const T = '(Fire|Cold|Lightning|Chaos)';
const FLAT: [RegExp, keyof ItemSums][] = [
  [new RegExp(`^${N} to maximum Life$`, 'i'), 'life'], [new RegExp(`^${N} to maximum Mana$`, 'i'), 'mana'],
  [new RegExp(`^${N} to maximum Energy Shield$`, 'i'), 'energyShield'], [new RegExp(`^${N} to Spirit$`, 'i'), 'spirit'],
  [new RegExp(`^${N} to Strength$`, 'i'), 'str'], [new RegExp(`^${N} to Dexterity$`, 'i'), 'dex'], [new RegExp(`^${N} to Intelligence$`, 'i'), 'int'],
];
const ALL_ATTR = new RegExp(`^${N} to all Attributes$`, 'i');
const ALL_RES = new RegExp(`^${N}% to all Elemental Resistances$`, 'i');
const RES = new RegExp(`^${N}% to ${T}(?: and ${T})?(?: and ${T})? Resistances?$`, 'i');
// P11c: maximum resistance lines.
const MAX_ONE = new RegExp(`^${N}% to maximum ${T} Resistance$`, 'i');
const MAX_ELE = new RegExp(`^${N}% to all maximum Elemental Resistances$`, 'i');
const MAX_ALL = new RegExp(`^${N}% to all maximum Resistances$`, 'i');
const MOVE = new RegExp(`^${N}% (increased|reduced) Movement Speed$`, 'i');

export function sumLines(lines: string[]): { sums: ItemSums; counted: string[]; other: string[] } {
  const sums = Object.fromEntries(KEYS.map((k) => [k, 0])) as unknown as ItemSums;
  const counted: string[] = [];
  const other: string[] = [];
  const add = (keys: (keyof ItemSums)[], v: string, sign = 1): void => { for (const k of keys) sums[k] += Number(v) * sign; };
  for (const raw of lines) {
    const line = raw.replace(/\((?:augmented|implicit|enchant|rune|crafted|fractured|desecrated)\)/gi, '').replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const flat = FLAT.find(([re]) => re.test(line));
    const attr = ALL_ATTR.exec(line);
    const all = ALL_RES.exec(line);
    const res = RES.exec(line);
    const move = MOVE.exec(line);
    const maxOne = MAX_ONE.exec(line);
    const maxEle = MAX_ELE.exec(line);
    const maxAll = MAX_ALL.exec(line);
    if (maxOne) add([`max${maxOne[2][0].toUpperCase()}${maxOne[2].slice(1).toLowerCase()}` as keyof ItemSums], maxOne[1]);
    else if (maxEle) add(['maxFire', 'maxCold', 'maxLightning'], maxEle[1]);
    else if (maxAll) add(['maxFire', 'maxCold', 'maxLightning', 'maxChaos'], maxAll[1]);
    else if (flat) add([flat[1]], (flat[0].exec(line) as RegExpExecArray)[1]);
    else if (attr) add(['str', 'dex', 'int'], attr[1]);
    else if (all) add(['fire', 'cold', 'lightning'], all[1]);
    else if (res) add([res[2], res[3], res[4]].filter(Boolean).map((t) => t.toLowerCase() as keyof ItemSums), res[1]);
    else if (move) add(['movement'], move[1], move[2].toLowerCase() === 'reduced' ? -1 : 1);
    else { other.push(line); continue; }
    counted.push(line);
  }
  return { sums, counted, other };
}

export interface SumChange { key: keyof ItemSums; label: string; now: number; next: number; diff: number }

// Only the sums that differ, in a fixed order.
export function sumChanges(now: ItemSums, next: ItemSums): SumChange[] {
  return KEYS.map((key) => ({ key, label: SUM_LABELS[key], now: now[key], next: next[key], diff: Math.round((next[key] - now[key]) * 100) / 100 })).filter((c) => c.diff !== 0);
}
