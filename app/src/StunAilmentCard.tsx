// D4b: the Ailment and Stun Defence card on the Defence tab. Numbers come from defence/stunDefence.ts and the mechanics pack.
import type { MechanicsPack } from './defence/types';
import type { GearItem } from './gear';
import { characterThresholds } from './defence/treeThreshold';
import type { TreeData } from './treeDataLib';
import type { Thresholds } from './defence/stunDefence';

export interface StunCardCharacter { defence?: Record<string, number>; gear?: GearItem[]; tree?: { nodes: number[] } }

export const NO_THRESHOLD_RULE = 'This rule pack has no player threshold rule, so the thresholds are not worked out.';
export const TREE_NOTE = 'Counted: your Life, worn gear, socketed jewels and the passive tree (flat and increased Stun, Ailment and Elemental Ailment Threshold lines, plus the Add a percent of maximum Energy Shield lines, worked out as that percent of your Energy Shield added before the increased bonus). Lines that need a condition (while Channelling, on Full Life) or scale with Strength or Dexterity are not counted. Flasks and charms are left out, as they only apply while used.';

const n = (x: number): string => Math.round(x).toLocaleString('en-US');
const rule = (pack: MechanicsPack, id: string) => pack.rules.find((r) => r.id === id)?.params ?? null;
const pct = (x: number): string => (x > 0 ? '+' : '') + x + '%';

function breakdown(base: number, flat: number, inc: number, life: number, factor: number): string {
  return 'Base ' + n(base) + ' (' + factor + ' x ' + n(life) + ' Life), gear ' + (flat >= 0 ? '+' : '') + n(flat) + ' flat, ' + pct(inc) + ' increased';
}

// What the passive tree adds, shown after the gear part so the gear text stays as it was.
function treeBit(flat: number, inc: number, esPct: number, es: number): string {
  const parts: string[] = [];
  if (flat) parts.push((flat > 0 ? '+' : '') + n(flat) + ' flat');
  if (esPct) parts.push('+' + n((es * esPct) / 100) + ' from ' + esPct + '% of Energy Shield');
  if (inc) parts.push(pct(inc) + ' increased');
  return parts.length ? ', passive tree ' + parts.join(', ') : '';
}

function rows(t: Thresholds, pack: MechanicsPack, d: Record<string, number>): [string, string][] {
  const out: [string, string][] = [];
  out.push(['Stun', 'Your Stun Threshold is ' + n(t.stun) + '. A hit at least this big always stuns you, and smaller hits stun you less often. The pack gives no lower chance below which a stun is ignored, so none is shown.']);
  if (t.heavyStun) out.push(['Heavy Stun', 'The pack scales heavy stun buildup on players by ' + t.heavyStun.scale + ' and heavy stun lasts ' + t.heavyStun.sec + ' s.']);
  if (t.freeze) out.push(['Freeze', 'Your Ailment Threshold is ' + n(t.ailment) + '. Freeze builds up with a player scale of ' + t.freeze.scale + ' and lasts ' + t.freeze.sec + ' s on you. Your Cold resistance is ' + (d.ColdResist ?? 0) + '%.']);
  if (t.chill) out.push(['Chill', 'Chill slows you by ' + t.chill.minPct + '% to ' + t.chill.maxPct + '%, set against your Ailment Threshold.']);
  if (t.shock) out.push(['Shock', 'Shock chance rises by ' + t.shock.perFactor + '% for each multiple of your Ailment Threshold in the hit. A shocked player takes ' + t.shock.takenIncPct + '% increased damage for ' + t.shock.sec + ' s. Your Lightning resistance is ' + (d.LightningResist ?? 0) + '%.']);
  const ig = rule(pack, 'ignite.duration');
  out.push(['Ignite', 'Ignite is fire damage over time' + (ig && typeof ig.sec === 'number' ? ' and lasts ' + ig.sec + ' s' : '') + '. It is set against your Ailment Threshold. Your Fire resistance is ' + (d.FireResist ?? 0) + '%.']);
  const bd = rule(pack, 'bleed.duration');
  const bm = rule(pack, 'bleed.moving_player');
  const es = rule(pack, 'es.bypass');
  out.push(['Bleed', 'Bleed is physical damage over time' + (bd && typeof bd.playerSec === 'number' ? ' and lasts ' + bd.playerSec + ' s on you' : '') + '.' + (bm && bm.movingMultiplierOnPlayer === 1 ? ' Moving does not make Bleed worse on you.' : '') + (es && es.bleed === true ? ' Bleed skips Energy Shield.' : '')]);
  const pd = rule(pack, 'poison.duration');
  out.push(['Poison', 'Poison is chaos damage over time' + (pd && typeof pd.sec === 'number' ? ' and lasts ' + pd.sec + ' s' : '') + '.' + (es && es.poison === true ? ' Poison skips Energy Shield.' : '') + ' Your Chaos resistance is ' + (d.ChaosResist ?? 0) + '%.']);
  return out;
}

export function StunAilmentCard({ character, pack, tree = null }: { character: StunCardCharacter; pack: MechanicsPack; tree?: TreeData | null }) {
  const d = character.defence ?? {};
  const life = typeof d.Life === 'number' ? d.Life : 0;
  const { t, gear: mods, tree: tm, es } = characterThresholds(character, tree, pack);
  return (
    <section className="card def-card ail-stun">
      <h3>Ailment and Stun Defence</h3>
      {!t ? <p className="muted">{life > 0 ? NO_THRESHOLD_RULE : 'This character has no Life value, so the thresholds are not worked out.'}</p> : (
        <div>
          <div className="table-wrap">
            <table className="def-t ail-stun-t">
              <thead><tr><th>Threshold</th><th className="r">Value</th><th>How it is made</th></tr></thead>
              <tbody>
                <tr><td><b>Stun Threshold</b></td><td className="r def-big">{n(t.stun)}</td><td>{breakdown(t.stunBase, mods.stunFlat, mods.stunInc, life, t.stunBase / life) + treeBit(tm.stunFlat, tm.stunInc, tm.stunEs, es)}</td></tr>
                <tr><td><b>Ailment Threshold</b></td><td className="r def-big">{n(t.ailment)}</td><td>{breakdown(t.ailmentBase, mods.ailFlat, mods.ailInc, life, t.ailmentBase / life) + treeBit(tm.ailFlat, tm.ailInc, tm.ailEs, es)}</td></tr>
              </tbody>
            </table>
          </div>
          {mods.lines.length ? <p className="def-hint">Gear lines used: {mods.lines.join('; ')}.</p> : <p className="def-hint">No Stun or Ailment Threshold lines on your worn gear.</p>}
          <ul className="ail-stun-list">
            {rows(t, pack, d).map(([k, text]) => <li key={k}><b>{k}:</b> {text}</li>)}
          </ul>
          {tm.lines.length ? <p className="def-hint">Passive tree lines used: {tm.lines.join('; ')}.</p> : null}
          {!tree && character.tree ? <p className="def-hint">Loading the passive tree data. Tree lines are added when it arrives.</p> : null}
          <p className="def-hint">{TREE_NOTE}</p>
        </div>
      )}
    </section>
  );
}
