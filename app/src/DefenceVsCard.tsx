// P10i: the Versus your build card for a pasted armour piece, belt, ring or amulet (mockup shots/P10-item-boots-desktop.png),
// and RememberVs, which keeps the build verdict for the Dashboard's Latest Item Analysis.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { pickPack } from './DefenceView';
import type { PackSet } from './defence/packLoader';
import type { ItemBase } from './gameDataLib';
import type { ParsedItem } from './itemParser';
import type { VsVerdict } from './itemVsBuild';
import { DEF_SAME_BELOW, compareDefence } from './itemVsDefence';
import { VERDICT_CLASS, defenceRows, delta, num, ringPick, saveLastVs } from './itemVsView';
import { OFFHAND } from './vsOffhand';
import { offhandTiles } from './vsOffhandCard';
import { JEWEL_HINT, jewelBase } from './vsJewels';
import type { Character } from './pobImport';

interface Props { item: ParsedItem; bases: ItemBase[]; character: Character | null; set: PackSet | null; packId?: string | null }
const SLOTS = ['Body Armour', 'Helmet', 'Gloves', 'Boots', 'Belt', 'Amulet', 'Ring', ...OFFHAND, 'Jewel'];
const OFF_HINT = "New for the off hand: block chance from the shield's base block and its block lines (block is a roll, so it does not change the biggest hit you survive), the skills the item grants, and for a bow build the quiver's added damage to attacks on your bow. Not counted: block bonuses from your passive tree, the rest of your gear, percent armour bonuses.";
const cap = (s: string): string => s[0].toUpperCase() + s.slice(1);
const CHIP = { lose: ['iv-bad', 'Lose'], gain: ['iv-good', 'Gain'], change: ['', 'Changes'], same: ['', 'Same'] } as const;

export function RememberVs({ item, verdict }: { item: ParsedItem; verdict: VsVerdict }) {
  useEffect(() => saveLastVs(item, verdict), [item, verdict.tone, verdict.label, verdict.headline]);
  return null;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="def plan iv">
      <section className="card def-card">
        <h3>Versus your build <span className="cf cf-confirmed">Defence engine</span></h3>
        {children}
      </section>
    </div>
  );
}

export default function DefenceVsCard({ item, bases, character, set, packId = null }: Props) {
  const [picked, setPick] = useState<{ item: ParsedItem; n: number } | null>(null);
  const pick = ringPick(picked, item);
  const base = bases.find((b) => b.name === item.baseType) ?? jewelBase(item);
  if (!base || !SLOTS.includes(base.itemClass)) return null;
  if (!character) return <Shell><p className="muted">Import your character on the Stats & import tab to compare this item with the one you wear.</p></Shell>;
  if (!set) return <Shell><p className="muted">Loading the rule packs...</p></Shell>;
  const r = compareDefence({ character, item, bases, pack: pickPack(set, packId)?.pack ?? null });
  if (r.kind !== 'ok') return <Shell><p className="iv-verdict"><span className="verdict verdict-cannot">{r.verdict.headline}</span> {r.reason}</p></Shell>;
  const n = pick !== null && r.options[pick] ? pick : r.pick;
  const o = r.options[n];
  const v = o.verdict;
  const shown = o.bases.map((b) => `${b.label} ${b.next ?? 'none'} against ${b.now ?? 'none'}`).join(', ');
  return (
    <Shell>
      <RememberVs item={item} verdict={r.verdict} />
      <p className="def-sub">
        {o.jewel ? (o.worn ? <>If this jewel replaces <b>{o.worn.name}</b> ({o.worn.base}) in its socket on your passive tree.</> : <>This jewel goes in an empty socket on your passive tree, so it is added to what you have.</>) : o.offhand ? <>{o.worn ? <>If this {base.itemClass.toLowerCase()} replaces <b>{o.worn.name}</b> ({o.worn.base}) in your {o.offhand.place}.</> : <>Your {o.offhand.place} is empty, so this {base.itemClass.toLowerCase()} is added to what you have.</>}{o.offhand.note ? ` ${o.offhand.note}` : ''}</> : o.worn ? <>If this item replaces <b>{o.worn.name}</b> ({o.worn.base}) in the {o.slot} slot.</> : <>Your {o.slot} slot is empty, so this item is added to what you have.</>}
      </p>
      {r.options.length > 1 ? (
        <p className="iv-pick">
          {r.options.map((x, i) => (
            <button key={i} type="button" className={i === n ? 'chipbtn on' : 'chipbtn'} aria-pressed={i === n} onClick={() => setPick({ item, n: i })}>
              {x.jewel ? x.jewel.label : x.slot}{i === r.pick ? ' (best)' : ''}
            </button>
          ))}
        </p>
      ) : null}
      <p className="iv-verdict"><span className={`verdict ${VERDICT_CLASS[v.tone]}`}>{v.label}</span> {v.text}</p>
      {o.bases.length ? (
        <p className="def-sub iv-bases">
          Base defences of the item, added to your numbers as flat changes (no passive tree percent bonuses): {o.bases.map((b) => `${b.label} ${b.now === null ? 'none' : num(b.now)} ${'\u2192'} ${b.next === null ? 'none' : num(b.next)}`).join(', ')}
        </p>
      ) : null}
      {o.offhand ? (
        <div className="tiles iv-tiles">
          {offhandTiles(o).map((t) => (
            <div className="tile" key={t.label}>
              <div className="k">{t.label}</div>
              <div className="big">{t.value}</div>
              <small>was {t.was} {t.delta ? <small className={t.up ? 'iv-up' : 'iv-down'}>{t.delta}</small> : null}</small>
            </div>
          ))}
        </div>
      ) : null}
      <div className="def-grid def-a1">
        <div>
          <h4 className="item-group">Resistances</h4>
          <div className="table-wrap"><table className="def-t">
            <thead><tr><th>Type</th><th className="r">Now</th><th className="r">With this</th><th className="r">Over cap</th></tr></thead>
            <tbody>
              {o.resists.map((x) => (
                <tr key={x.type} className={x.next < x.now ? 'weak' : undefined}>
                  <td>{cap(x.type)}</td><td className="r">{x.now}%</td><td className="r">{x.next}%</td><td className="r">{x.overNow} {'\u2192'} {x.overNext}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
        <div>
          <h4 className="item-group">Biggest hit you survive</h4>
          <div className="table-wrap"><table className="def-t">
            <thead><tr><th>Damage</th><th className="r">Now</th><th className="r">With this</th><th className="r">Change</th></tr></thead>
            <tbody>
              {o.maxHits.map((h) => (
                <tr key={h.type} className={h.change !== null && h.change <= -DEF_SAME_BELOW ? 'weak' : undefined}>
                  <td>{cap(h.type)}{h.weakestNext ? <small className="muted"> weakest</small> : null}</td>
                  <td className="r">{num(h.now)}</td><td className="r">{num(h.next)}</td>
                  <td className="r">{h.change !== null ? <small className={h.change >= 0 ? 'iv-up' : 'iv-down'}>{delta(h.change)}</small> : null}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>
      <h4 className="item-group">What you lose and gain</h4>
      <ul className="iv-lines">
        {defenceRows(o).map((x, i) => (
          <li key={i}>
            <span className={`chip ${CHIP[x.state][0]}`}>{CHIP[x.state][1]}</span> {x.text}
            {x.note ? <small className="muted"> {x.note}</small> : null}
          </li>
        ))}
      </ul>
{o.offhand ? <p className="def-hint">{OFF_HINT}</p> : null}
      {o.jewel ? <p className="def-hint">{JEWEL_HINT}</p> : null}
      <p className="def-hint">
        Worked out with the defence engine on your imported numbers.{shown ? ` Base values, shown only: ${shown}.` : ''} Not counted: {r.notCounted.join('; ')}.
      </p>
    </Shell>
  );
}
