// D7: the Defence ranking card on the Defence tab. Numbers come from defence/rank.ts, which re-orders the defence view.
import { buildDefenceRank } from './defence/rank';
import { characterThresholds } from './defence/treeThreshold';
import type { MechanicsPack } from './defence/types';
import type { DefenceView } from './defence/view';
import type { StunCardCharacter } from './StunAilmentCard';
import type { TreeData } from './treeDataLib';

const n = (x: number): string => Math.round(x).toLocaleString('en-US');
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const Bar = ({ pct }: { pct: number }) => <span className="rank-bar"><i style={{ width: Math.max(0, Math.min(100, pct)) + '%' }} /></span>;

export function DefenceRankCard({ v, character, pack, tree = null }: { v: DefenceView; character: StunCardCharacter; pack: MechanicsPack; tree?: TreeData | null }) {
  const { t } = characterThresholds(character, tree, pack);
  const r = buildDefenceRank(v, t ? { stun: t.stun, ailment: t.ailment } : null);
  return (
    <section className="card def-card def-rank" id="def-rank">
      <h3>Defence ranking</h3>
      <p className="rank-fix"><b>Fix first:</b> {r.fixFirst}</p>
      <div className="def-grid def-a1">
        <div>
          <h4>Hits you survive, weakest first</h4>
          <ol className="rank-list">
            {r.types.map((x) => (
              <li key={x.type} className={x.weakest ? 'rank-weak' : undefined}>
                <b>{cap(x.type)}</b> {n(x.hit)} <span className="muted">({Math.round(x.pctOfBest)}% of your best)</span>
                <Bar pct={x.pctOfBest} />
                <span className="rank-why">{x.why}</span>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <h4>Layers against a {n(v.input.size)} {v.input.type} hit</h4>
          <ul className="rank-list">
            {r.layers.map((x) => (
              <li key={x.id}><b>{x.label}</b> {Math.round(x.pct * 10) / 10}% <span className="muted">{x.kind === 'reduces' ? 'less damage' : 'chance to avoid'}</span><Bar pct={x.pct} /></li>
            ))}
          </ul>
          <h4>Pool</h4>
          <p className="rank-why">{r.pools.length ? r.pools.map((p) => p.label + ' ' + Math.round(p.pct) + '%').join(', ') : 'No pool numbers.'} of {n(v.pools.total)}</p>
          {r.extras.length ? <h4>Also counted</h4> : null}
          <ul className="rank-list">{r.extras.map((x) => <li key={x.label}><b>{x.label}</b> {x.value}</li>)}</ul>
        </div>
      </div>
      <p className="rank-why">Ranked from the numbers on this tab. Armour and Resistance cut damage every time; Evade, Deflect and Block are chances.</p>
    </section>
  );
}
