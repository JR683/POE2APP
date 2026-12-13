// KI2: the class starting values of the 1.0 game, from Path of Building (the PoE2 fork): the starting Strength, Dexterity and Intelligence of each
// class, and what level and those attributes give before any gear or passive tree: Life, Mana and Evasion. Plain data and maths; no screen code.
import raw from '../../../data/patch/class-base.json?raw';

export interface Attrs { str: number; dex: number; int: number }
export interface BaseConsts { lifePerLevel: number; lifeAdded: number; manaPerLevel: number; manaAdded: number; lifePerStrength: number; manaPerIntelligence: number; evasion: number; maxLevel: number }
export interface ClassBaseFile { schema: 1; id: string; patchFrom: string; source: { title: string; url: string; commit: string }; constants: BaseConsts; classes: Record<string, Attrs> }
export interface ClassStart extends Attrs { className: string; level: number; life: number; mana: number; evasion: number; lifeMaths: string; manaMaths: string }

const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const KEYS: Array<keyof BaseConsts> = ['lifePerLevel', 'lifeAdded', 'manaPerLevel', 'manaAdded', 'lifePerStrength', 'manaPerIntelligence', 'evasion', 'maxLevel'];

export function parseClassBase(text: string): ClassBaseFile | null {
  let j: Partial<ClassBaseFile>;
  try {
    j = JSON.parse(text) as Partial<ClassBaseFile>;
  } catch {
    return null;
  }
  if (!j || j.schema !== 1 || typeof j.id !== 'string' || !j.source || typeof j.source.url !== 'string' || typeof j.source.commit !== 'string' || !j.constants || !j.classes) return null;
  if (!KEYS.every((k) => fin((j.constants as unknown as Record<string, unknown>)[k]))) return null;
  for (const a of Object.values(j.classes)) if (!a || !fin(a.str) || !fin(a.dex) || !fin(a.int)) return null;
  return j as ClassBaseFile;
}

export const CLASS_BASE = parseClassBase(raw);

// The starting values of a class at a level (1 to 100), or null when the file or the class is not known.
export function classStart(file: ClassBaseFile | null, className: string, level: number): ClassStart | null {
  const a = file ? file.classes[className] : undefined;
  if (!file || !a) return null;
  const c = file.constants;
  const lv = Math.max(1, Math.min(c.maxLevel, Math.floor(fin(level) ? level : 1)));
  const lifeFlat = c.lifePerLevel * lv + c.lifeAdded;
  const manaFlat = c.manaPerLevel * lv + c.manaAdded;
  const life = lifeFlat + c.lifePerStrength * a.str;
  const mana = manaFlat + c.manaPerIntelligence * a.int;
  return {
    className, level: lv, ...a, life, mana, evasion: c.evasion,
    lifeMaths: c.lifePerLevel + ' x ' + lv + ' + ' + c.lifeAdded + ' = ' + lifeFlat + ', plus ' + c.lifePerStrength + ' x ' + a.str + ' Strength = ' + life,
    manaMaths: c.manaPerLevel + ' x ' + lv + ' + ' + c.manaAdded + ' = ' + manaFlat + ', plus ' + c.manaPerIntelligence + ' x ' + a.int + ' Intelligence = ' + mana,
  };
}
