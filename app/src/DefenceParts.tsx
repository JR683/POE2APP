// Cards for the Defence tab (option A) and the Dashboard card. Each part shows numbers from the view model only.
import type { ReactNode } from 'react';
import type { RuleNote } from './defence/accuracy';
import type { Confidence } from './defence/types';
import type { DefenceView } from './defence/view';
import { CONF_LABEL, DERIVED_PDR, TYPE_LABEL, barPct, curveScale, num, pct, signedPct, stackWidths, tidy } from './defenceUi';

export function Badge({ c, title }: { c: Confidence; title?: string }) {
  return <span className={`cf cf-${c}`} title={title}>{CONF_LABEL[c]}</span>;
}
export function Derived({ text = DERIVED_PDR }: { text?: string }) {
  return <span className="cf cf-derived" title="Worked out from what Path of Building shows">Δ {text}</span>;
}
export function Rules({ rules }: { rules: RuleNote[] }) {
  return <>{rules.map((r) => <span key={r.id} className={`cf cf-${r.confidence} rid`} title={r.claim}>{r.id}</span>)}</>;
}
export function Maths({ children, open = false, label = 'Show the maths' }: { children: ReactNode; open?: boolean; label?: string }) {
  return (
    <details className="maths" open={open}>
      <summary>{label}</summary>
      <div className="maths-body">{children}</div>
    </details>
  );
}
function Card({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="card def-card">
      <h3>{title}{extra}</h3>
      {children}
    </section>
  );
}
const Hint = ({ children }: { children: ReactNode }) => <p className="def-hint">{children}</p>;

export function Legend() {
  return (
    <div className="legend">How sure: <Badge c="confirmed" /> <Badge c="community-tested" /> <Badge c="unverified" /> <Derived /> <span className="cf cf-assumed">cap assumed</span></div>
  );
}

export function PoolsCard({ v }: { v: DefenceView }) {
  const p = v.pools;
  const [es, life, ward] = stackWidths([p.energyShield, p.life, p.ward]);
  return (
    <Card title="Pools">
      <div className="stack" role="img" aria-label={`Energy Shield ${num(p.energyShield)}, Life ${num(p.life)}, Runic Ward ${num(p.ward)}`}>
        <span className="bar-es" style={{ width: `${es}%` }}>{es > 9 ? num(p.energyShield) : ''}</span>
        <span className="bar-life" style={{ width: `${life}%` }}>{life > 9 ? num(p.life) : ''}</span>
        <span className="bar-ward" style={{ width: `${ward}%` }}>{ward > 9 ? num(p.ward) : ''}</span>
      </div>
      <div className="leg">
        <span><i className="sw bar-es" />Energy Shield <b>{num(p.energyShield)}</b></span>
        <span><i className="sw bar-life" />Life <b>{num(p.life)}</b></span>
        <span><i className="sw bar-ward" />Runic Ward <b>{num(p.ward)}</b></span>
        <span><i className="sw bar-mana" />Mana <b>{num(p.mana)}</b> (not a hit pool)</span>
      </div>
      <Hint>A hit takes Energy Shield first, then Life down to 1, then Runic Ward, then the last point of Life. Chaos does double to Energy Shield. <Rules rules={p.rules} /></Hint>
    </Card>
  );
}

export function MaxHitCard({ v }: { v: DefenceView }) {
  return (
    <Card title="Biggest hit you survive">
      <div className="table-wrap">
        <table className="def-t mx">
          <thead><tr><th>Type</th><th className="r">Biggest hit you survive</th><th className="r">If deflected</th><th className="r">PoB shows</th><th>How sure</th></tr></thead>
          <tbody>
            {v.maxHits.map((m) => (
              <tr key={m.type} className={m.weakest ? 'weak' : undefined}>
                <td className={m.type}>{TYPE_LABEL[m.type]}</td>
                <td className="r def-big">{num(m.hit)}</td>
                <td className="r" data-l="If deflected">{num(m.deflectedHit)}</td>
                <td className="r muted" data-l="Path of Building shows"><span>{num(m.pob)} <small>{m.diffPct === null ? '' : `(${signedPct(m.diffPct)})`}</small></span></td>
                <td><Badge c={m.confidence} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Hint>
        Every avoidance roll fails and nothing recovers. Includes Energy Shield, Life and Runic Ward, and Path of Building&apos;s default enemy penetration. Maximum resistance is assumed where Path of Building did not export it. <span className="chipbtn weak">Weakest: {TYPE_LABEL[v.weakest]}</span>
      </Hint>
      {v.mods.shift.map((m) => <p key={m} className="def-hint">{m}</p>)}
      <p className="def-hint">{v.mods.note}</p>
    </Card>
  );
}

export function MaxHitTiles({ v }: { v: DefenceView }) {
  return (
    <div className="tiles">
      {v.maxHits.map((m) => (
        <div key={m.type} className={m.weakest ? 'tile weak' : 'tile'}>
          <div className={`k ${m.type}`}>{TYPE_LABEL[m.type]}</div>
          <div className="big">{num(m.hit)}</div>
          <small>{m.weakest ? 'weakest type' : 'biggest hit you survive'}</small>
          <Badge c={m.confidence} />
        </div>
      ))}
    </div>
  );
}

export function ArmourCard({ v }: { v: DefenceView }) {
  const a = v.armour;
  const s = curveScale(a.curve);
  const size = v.input.size;
  return (
    <Card title="Armour and extra reduction">
      <dl className="kv">
        <dt>Armour</dt><dd className="def-big">{num(a.armour)}</dd>
        <dt>Armour alone, this {num(size)} hit</dt><dd>{pct(a.reductionPct)} less</dd>
        <dt>PoB total, its {num(a.pobEnemyHit)} hit</dt><dd>{pct(a.pobTotal, 0)}</dd>
        <dt>Extra physical reduction</dt><dd>{pct(a.extraPdr, 2)}</dd>
        <dt>Highest total allowed</dt><dd>{pct(a.capPct, 0)}</dd>
      </dl>
      {a.derived ? <p className="def-line"><Derived /></p> : null}
      {v.mods.armour.map((m) => <p key={m} className="def-hint">{m}</p>)}
      <Maths>
        <p>Armour takes <code>Armour ÷ (Armour + {a.k ?? '?'} × hit)</code> off a hit: <code>{num(a.armour)} ÷ ({num(a.armour)} + {a.k ?? '?'} × {num(size)}) = {pct(a.reductionPct, 2)}</code> less.</p>
        {a.derived ? <p>Path of Building shows {pct(a.pobTotal, 0)} against its own {num(a.pobEnemyHit)} hit. Armour alone gives {pct(a.pobArmourPct, 2)} there, so the extra is {pct(a.extraPdr, 2)} (never below 0).</p> : null}
        <p>Extra reduction adds to Armour and the total stops at {pct(a.capPct, 0)}. Armour does not work against damage over time. <Rules rules={a.rules} /></p>
      </Maths>
      <svg className="chart" viewBox="0 0 320 112" role="img" aria-label="How much Armour takes off as the hit gets bigger">
        <rect x="30" y="10" width="270" height="80" fill="none" stroke="#232c4d" />
        {[0, 50, 100].map((t) => (
          <g key={t}>
            <line x1="30" x2="300" y1={s.yOf(t)} y2={s.yOf(t)} stroke="#1a2240" />
            <text x="2" y={s.yOf(t) + 3}>{t}%</text>
          </g>
        ))}
        <polyline points={s.points} fill="none" stroke="#c9a55a" strokeWidth="2" />
        <line x1={s.xOf(size)} x2={s.xOf(size)} y1="10" y2="90" stroke="#f1c46b" strokeDasharray="3 3" />
        <circle cx={s.xOf(size)} cy={s.yOf(a.reductionPct)} r="4" fill="#f1c46b" />
        {s.ticks.map((t) => <text key={t} x={s.xOf(t)} y="104" textAnchor="middle">{num(t)}</text>)}
      </svg>
      <div className="mini"><span>Hit size (log scale)</span><span>At {num(size)}: <b>{pct(a.reductionPct)}</b> less</span></div>
    </Card>
  );
}

export function ResistCard({ v }: { v: DefenceView }) {
  return (
    <Card title="Resistances">
      {v.resists.map((r) => {
        const scale = Math.max(r.max, 100);
        return (
          <div key={r.type} className="rrow">
            <span className={r.type}>{TYPE_LABEL[r.type]}</span>
            <span className="bar" role="img" aria-label={`${r.shown}% of a ${r.max}% cap`}><i className="bar-gold" style={{ width: `${barPct(r.shown, scale)}%` }} /><b className="tick" style={{ left: `${barPct(r.max, scale)}%` }} /></span>
            <span>{num(r.shown)}% <span className="muted">/ {num(r.max)}%</span></span>
            <small>{r.over > 0 ? `+${num(r.over)}% over the cap, wasted for now · ` : ''}{r.maxAssumed ? 'cap assumed' : 'cap from Path of Building'}{r.penetration !== null ? ` · ${num(r.penetration)}% penetration in max hit` : ''}</small>
          </div>
        );
      })}
    </Card>
  );
}

export function AvoidCard({ v }: { v: DefenceView }) {
  const a = v.avoid;
  const acc = v.accuracy.used;
  return (
    <Card title="Evade, Deflect, Block">
      <dl className="kv">
        <dt>Evade{acc !== null ? `, accuracy ${num(acc)}` : ''}</dt><dd>{pct(a.evadePct)}</dd>
        <dt>Deflect</dt><dd>{a.deflectionRating > 0 ? pct(a.deflectPct) : `none (rating ${num(a.deflectionRating)})`}</dd>
        <dt>Block</dt><dd>{pct(a.blockPct, 0)}</dd>
        <dt>Hit lands in full</dt><dd>{pct(a.landsPct)}</dd>
      </dl>
      {a.byHit.length ? (
        <>
          <h4>By hit type, from Path of Building</h4>
          <p className="def-hint">Path of Building works these out against its own default enemy, so evade can differ from the line above. Spell hits use spell block.</p>
          <dl className="kv">
            {a.byHit.map((h) => [
              <dt key={h.source}>{h.label} hits</dt>,
              <dd key={h.source + '-v'}>evade {pct(h.evadePct)}, block {pct(h.blockPct, 0)}, expected {num(h.expected)}</dd>,
            ])}
          </dl>
        </>
      ) : null}
      <div className="sum">
        <div><small>Worst case</small><b>{num(a.worst)}</b></div>
        <div><small>Expected</small><b>{num(a.expected)}</b></div>
        <div><small>Evade, deflect, block</small><b>−{num(100 - a.landsPct)}%</b></div>
      </div>
      {a.notes.map((n) => <p key={n} className="def-hint">{n}</p>)}
      <Maths>
        <p>Expected = worst case × (1 − evade) × (1 − deflect × 40%) × (1 − block) = <code>{num(a.worst)} × {pct(a.landsPct)} = {num(a.expected)}</code>.</p>
        <p>{acc === null ? 'No monster accuracy is set, so Path of Building\u2019s own evade and deflect numbers are used.' : `Monster accuracy ${num(acc)} (${v.accuracy.source === 'typed' ? 'typed in' : `monster level ${num(v.accuracy.level)}`}).`} <Rules rules={a.rules} /></p>
      </Maths>
    </Card>
  );
}

export function AilmentCard({ v }: { v: DefenceView }) {
  return (
    <Card title="Bleed, Poison, Ignite">
      <div className="table-wrap">
        <table className="def-t ail">
          <thead><tr><th>After a hit</th><th className="r">Each second</th><th className="r">Lasts</th><th className="r">Total</th><th className="r">Left after</th><th>How sure</th></tr></thead>
          <tbody>
            {v.ailments.map((a) => (
              <tr key={a.ailment}>
                <td><b>{a.label}</b><br /><small className="muted">from a {num(a.size)} {a.from} hit</small></td>
                <td className="r" data-l="Each second"><span>{num(a.perSecond)}/s{a.regenCut > 0 ? <><br /><small className="muted">− {num(a.regenCut / a.durationSec, 1)} regen = {num(a.net / a.durationSec)}/s</small></> : a.regenPerSec > 0 ? <><br /><small className="muted">Shield takes it, no regen</small></> : null}</span></td>
                <td className="r" data-l="Lasts">{num(a.durationSec, a.durationSec % 1 ? 1 : 0)} s</td>
                <td className="r def-big" data-l="Total"><span>{num(a.net)}{a.regenCut > 0 ? <><br /><small className="muted">was {num(a.total)}</small></> : null}</span></td>
                <td className="r" data-l="Left after"><span>Life {num(a.lifeLeft)}<br /><small className="muted">Shield {num(a.esLeft)}</small></span></td>
                <td><Badge c={a.confidence} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Hint>Bleed and Poison skip Energy Shield. Moving does not make Bleed worse on you. Poison and Ignite rates come only from Path of Building, so they stay unverified. Starts from full pools. Life regeneration is taken off the damage each second. Energy Shield does not recharge while an Ignite keeps hitting it.</Hint>
    </Card>
  );
}

export function TraceCard({ v }: { v: DefenceView }) {
  return (
    <Card title={`Layer by layer, for the ${num(v.example.size)} ${v.example.type} hit`} extra={<Badge c={v.confidence} />}>
      <Maths open label="Show the maths for the whole hit">
        <ol className="trace">
          {v.trace.map((t, i) => (
            <li key={`${t.stage}-${t.layer}-${i}`} className={t.applies ? undefined : 'off'}>
              <span className="st">S{t.stage}</span>
              <span className="nm">{t.layer}</span>
              <span className="ch">{tidy(t.change)}</span>
              <p className="why">{tidy(t.why ?? '')} <Rules rules={t.rules} /></p>
            </li>
          ))}
        </ol>
      </Maths>
    </Card>
  );
}

export function NotCalculatedCard({ v }: { v: DefenceView }) {
  return (
    <Card title="Not worked out yet">
      <ul className="todo">{v.notCalculated.map((n) => <li key={n}>{n}</li>)}</ul>
      {v.assumptions.length ? <Maths label="Assumptions"><ul className="todo">{v.assumptions.map((a) => <li key={a}>{a}</li>)}</ul></Maths> : null}
    </Card>
  );
}
