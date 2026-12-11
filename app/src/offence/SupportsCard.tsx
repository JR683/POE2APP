// O6d: the supports card on the Offence tab (approved mockup O6-A: a ledger, one row per gem). Everything it shows comes from
// buildSupportsView (supportsView.ts); the pack size and the all projectiles hit switch live on the card and are not saved.
import { useState } from 'react';
import { Maths } from '../DefenceParts';
import type { GemSet } from './gemLoader';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { buildSupportsView } from './supportsView';
import type { Scenario } from './supportsView';
import { DEFAULT_PACK } from './useModel';
import PobCheckPart from './PobCheckCard';
import { pobCheck, spellMissing } from './pobCheck';
import type { CheckCtx } from './pobCheck';

const clampPack = (v: string): number => Math.min(10, Math.max(1, Math.floor(Number(v)) || DEFAULT_PACK));

interface Props { offence?: Offence; set: GemSet | null | undefined; initialScenario?: Scenario; check?: CheckCtx }
export default function SupportsCard({ offence, set, initialScenario = 'one', check }: Props) {
  const [scenario, setScenario] = useState<Scenario>(initialScenario);
  const [pack, setPack] = useState(DEFAULT_PACK);
  const [allHit, setAllHit] = useState(false);
  const use = damageUse(offence, set, { pack, allProjectilesHit: allHit }).use;
  const v = buildSupportsView(use, set, scenario);
  const r = use.result;
  const at = offence && set && r && check ? { o: offence, set, name: use.name, r, ...check } : null;
  const ck = at ? pobCheck({ ...at, missing: spellMissing(v.notCounted) }) : null;
  if (!v.show) return null;
  return (
    <section className="card def-card sup-card">
      <div className="sup-top">
        <h3>{v.title} <span className="sup-phase">{v.phase}</span></h3>
        <span className={`cf cf-${v.conf}`}>{v.chip}</span>
      </div>
      <p className="def-hint">
        {v.sub}{' '}
        <span className="sup-seg" role="group" aria-label="Enemies">
          <button type="button" className={scenario === 'one' ? 'on' : undefined} onClick={() => setScenario('one')}>One enemy</button>
          <button type="button" className={scenario === 'pack' ? 'on' : undefined} onClick={() => setScenario('pack')}>Pack of {pack} per area</button>
        </span>
      </p>
      <div className="sup-assume">
        <b>Assumes:</b> one enemy in the middle of the first area; for a pack, {pack} enemies stand in every area. Change these on the card. Projectiles hit one enemy once unless you switch &ldquo;all projectiles hit&rdquo; on.
        <span className="sup-set">
          <label>Enemies per area <input type="number" min={1} max={10} value={pack} onChange={(e) => setPack(clampPack(e.target.value))} /></label>
          <label><input type="checkbox" checked={allHit} onChange={(e) => setAllHit(e.target.checked)} /> All projectiles hit</label>
        </span>
      </div>
      <div className="table-wrap">
        <table className="sup-t">
          <thead><tr><th>Gem</th><th>What the app counted</th><th className="n">Hit after it</th></tr></thead>
          <tbody>
            {v.rows.map((r, i) => (
              <tr key={i} className={r.off ? 'off' : undefined}>
                <td><b>{r.gem}</b><small>{r.sub}</small></td>
                <td>{r.fx.map((f, j) => <span key={j} className={`fx ${f.tone}`}>{f.text}</span>)}</td>
                <td className="n">{r.hit}</td>
              </tr>
            ))}
            <tr className="tot"><td colSpan={2}>Average hit on one enemy</td><td className="n">{v.total}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="tiles off-tiles">
        {v.tiles.map((t) => <div className="tile" key={t.label}><div className="k">{t.label}</div><div className="big">{t.value}</div><small>{t.sub}</small></div>)}
      </div>
      <p className="def-hint"><b className="sup-nc">Not counted:</b> {v.notCounted}</p>
      <PobCheckPart v={ck} />
      <Maths>{v.maths.map((l) => <p key={l}><code>{l}</code></p>)}</Maths>
    </section>
  );
}
