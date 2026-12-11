// BPICONS1b: the full item in the Build Planner gear notes (approved look A): what the import kept of the item, the base item's own
// numbers (marked base) and the weapon damage worked out by the Offence engine. Nothing is fetched or guessed.
import type { MechanicsPack } from './defence/types';
import type { ItemBase } from './gameDataLib';
import type { GearItem, GearKind } from './gear';
import { weaponBaseOf } from './offence/bases';
import { WEAPON_DMG, weaponStats } from './offence/weapon';

export interface FullMod { text: string; tag: string; nc: boolean }
export interface FullItem { meta: string[]; base: string[]; corrupted: boolean; dmg: { rows: [string, string][]; dps: string; nc: number } | null; mods: FullMod[] }

const DASH = String.fromCharCode(8211);
const n = (v: number): string => Math.round(v).toLocaleString('en-US');
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const TAG: Partial<Record<GearKind, string>> = { implicit: 'implicit', rune: 'rune', enchant: 'enchant', crafted: 'crafted', fractured: 'fractured', desecrated: 'desecrated' };

// The worn item behind a gear block: same name and base, else the same name.
export function gearFor(gear: GearItem[] | undefined, name: string, base: string): GearItem | null {
  const all = gear ?? [];
  return all.find((g) => g.name === name && g.base === base) ?? all.find((g) => g.name === name) ?? null;
}

// pack is null when the weapon numbers must not be worked out (no pack, or game data without weapon numbers).
export function fullItem(g: GearItem, bases: ItemBase[], pack: MechanicsPack | null): FullItem {
  const b = bases.find((x) => x.name === g.base) ?? null;
  const meta: string[] = [];
  if (b) meta.push(b.itemClass);
  if (g.itemLevel) meta.push(`Item level ${g.itemLevel}`);
  if (g.quality) meta.push(`Quality +${g.quality}%`);
  for (const [k, v] of [['Armour', g.armour], ['Evasion', g.evasion], ['Energy shield', g.energyShield], ['Ward', g.ward]] as const) if (v) meta.push(`${k} ${n(v)}`);
  if (g.runes.length) meta.push(`Runes: ${g.runes.join(', ')}`);
  const base: string[] = [];
  if (b) {
    const req = [b.level ? `Level ${b.level}` : '', ...(['str', 'dex', 'int'] as const).filter((k) => b[k] > 0).map((k) => `${b[k]} ${cap(k)}`)].filter(Boolean);
    if (req.length) base.push(`Requires ${req.join(', ')}`);
    if (b.block) base.push(`Block chance ${b.block}%`);
  }
  const wb = pack ? weaponBaseOf(bases, g.base) : null;
  const ws = wb && pack ? weaponStats({ quality: g.quality, lines: g.lines.map((l) => l.text) }, wb, pack) : null;
  const nc = new Set(ws?.notCounted ?? []);
  const rows: [string, string][] = [];
  for (const t of WEAPON_DMG) {
    const r = ws?.damage[t];
    if (r) rows.push([`${cap(t)} damage`, `${n(r.min)}${DASH}${n(r.max)}`]);
  }
  const dmg = ws ? { rows: [...rows, ['Attacks per second', ws.attackRate.toFixed(2)], ['Critical hit chance', `${ws.critChance.toFixed(2)}%`]] as [string, string][], dps: ws.totalDps.toFixed(1), nc: nc.size } : null;
  return { meta, base, corrupted: g.corrupted, dmg, mods: g.lines.map((l) => ({ text: l.text, tag: TAG[l.kind] ?? '', nc: nc.has(l.text) })) };
}

export function ItemFull({ f }: { f: FullItem }) {
  return (
    <div className="gi-stats">
      <div className="gi-meta">{f.meta.map((m, i) => <span key={i}>{m}</span>)}{f.base.map((m, i) => <span key={`b${i}`}>{m} <em>(base)</em></span>)}{f.corrupted ? <span className="gt-corr">Corrupted</span> : null}</div>
      {f.dmg ? (
        <div className="gt-dmg">
          {f.dmg.rows.map(([k, v]) => <div className="gt-row" key={k}><span>{k}</span><b>{v}</b></div>)}
          <div className="gt-row gt-dps"><span>Weapon DPS</span><b>{f.dmg.dps}</b></div>
          <small>Worked out on this PC from the base numbers and the item's own lines, before skills, supports, passive tree and enemy.{f.dmg.nc ? <span className="gt-mark">{f.dmg.nc} {f.dmg.nc === 1 ? 'line' : 'lines'} not counted</span> : null}</small>
        </div>
      ) : null}
      <div className="gi-mods">
        {f.mods.map((m, i) => <div className={m.tag ? `gt-mod gt-${m.tag}` : 'gt-mod'} key={i}>{m.text}{m.tag ? <i>{m.tag}</i> : null}{m.nc ? <i>not counted</i> : null}</div>)}
        {f.mods.length ? null : <div className="gt-note">The import kept no lines for this item.</div>}
      </div>
    </div>
  );
}
