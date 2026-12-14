// DX4: the damage card for a weapon attack (with the enemy picker) and the "Your other skills" card. Everything they show comes from
// attackView.ts and otherView.ts. The enemy pick and the heavy-stunned tick are saved in this browser only (poe2app.enemy).
import { useState } from 'react';
import { Maths } from '../DefenceParts';
import { CONF_LABEL } from '../defenceUi';
import type { SkillData } from '../skillDataLib';
import { attackView } from './attackView';
import type { AtkRow, AttackView, Scenario } from './attackView';
import { armourKOf, loadPick, makeBasis, savePick } from './enemyPick';
import type { EnemyPick } from './enemyPick';
import type { GemSet } from './gemLoader';
import { loadTicks } from './modPool';
import type { ModPool } from './modPool';
import { otherView } from './otherView';
import type { OtherView } from './otherView';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import type { MechanicsPack } from '../defence/types';
import { DEFAULT_PACK } from './useModel';
import PobCheckPart from './PobCheckCard';
import { attackMissing, pobCheck } from './pobCheck';
import { critBonusOf } from './crit';
import type { PobCheck } from './pobCheck';
import type { WeaponStats } from './weapon';
import type { OffHand } from './dualWield';

const kindClass = (k: string): string => (k === 'Warcry' ? 'cry' : k === 'Herald' ? 'her' : 'cur');
function Kind({ kind }: { kind: string }) {
  return kind ? <span className={`dx-kind ${kindClass(kind)}`}>{kind}</span> : null;
}
function Name({ kind, name }: { kind: string; name: string }) {
  return (
    <span className="dx-nw">
      <Kind kind={kind} />
      <b>{name}</b>
    </span>
  );
}

function Row({ r, flip }: { r: AtkRow; flip: (line: string) => void }) {
  const t = r.tick;
  return (
    <tr className={r.off ? 'off' : undefined}>
      <td>
        <Name kind={r.kind} name={r.gem} />
        <small>{r.sub}</small>
      </td>
      <td data-l="Counted">
        {t ? (
          <label>
            <input type="checkbox" checked={t.on} onChange={() => flip(t.line)} /> {t.line}
          </label>
        ) : null}{' '}
        {r.fx.map((f, i) => (
          <span key={i} className={`fx ${f.tone}`}>
            {f.text}
          </span>
        ))}
        {r.pob ? <span className="dx-pob">Path of Building does not count this</span> : null}
      </td>
      <td className="n" data-l="Hit after it">
        {r.hit}
      </td>
    </tr>
  );
}

interface CardProps {
  v: AttackView;
  scenario: Scenario;
  onScenario: (s: Scenario) => void;
  onEnemy: (id: string) => void;
  check?: PobCheck | null;
  flip: (line: string) => void;
}
export function AttackCard({ v, scenario, onScenario, onEnemy, flip, check }: CardProps) {
  const some = v.others.length > 0;
  return (
    <section className="card def-card sup-card dx-card">
      <div className="sup-top">
        <h3>
          {v.title} <span className="sup-phase">{v.phase}</span>
        </h3>
        <span className="cf cf-unverified">{CONF_LABEL.unverified}</span>
      </div>
      <p className="def-hint">
        {v.sub}{' '}
        <span className="sup-seg" role="group" aria-label="Enemies">
          <button
            type="button"
            className={scenario === 'one' ? 'on' : undefined}
            onClick={() => onScenario('one')}
          >
            One enemy
          </button>
          <button
            type="button"
            className={scenario === 'pack' ? 'on' : undefined}
            onClick={() => onScenario('pack')}
          >
            Pack of {DEFAULT_PACK} per area
          </button>
        </span>
      </p>
      <div className="dx-enemy">
        <b>Enemy</b>
        <span className="sup-seg" role="group" aria-label="Enemy">
          {v.picks.map((p) => (
            <button
              type="button"
              key={p.id}
              className={p.on ? 'on' : undefined}
              onClick={() => onEnemy(p.id)}
            >
              {p.label}
            </button>
          ))}
        </span>
        <span>{v.line}</span>
      </div>
      <p className="dx-note">{v.note}</p>
      <div className="sup-assume">
        <b>Assumes:</b> {v.assume}
      </div>
      <div className="table-wrap">
        <table className="sup-t dx-stack">
          <thead>
            <tr>
              <th>Gem</th>
              <th>What the app counted</th>
              <th className="n">Hit after it</th>
            </tr>
          </thead>
          <tbody>
            {v.rows.map((r, i) => (
              <Row key={i} r={r} flip={flip} />
            ))}
            <tr className="tot">
              <td colSpan={2}>
                {some ? 'Average hit before your other skills' : 'Average hit on one enemy'}
              </td>
              <td className="n">{v.before}</td>
            </tr>
            {v.others.map((r, i) => (
              <Row key={`o${i}`} r={r} flip={flip} />
            ))}
            {some ? (
              <tr className="tot">
                <td colSpan={2}>Average hit with your other skills (before the enemy)</td>
                <td className="n">{v.after}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="tiles off-tiles">
        {v.tiles.map((t) => (
          <div className="tile" key={t.label}>
            <div className="k">{t.label}</div>
            <div className="big">{t.value}</div>
            <small>{t.sub}</small>
          </div>
        ))}
      </div>
      <p className="def-hint">
        <b className="sup-nc">Not counted:</b> {v.notCounted}
      </p>
      <PobCheckPart v={check ?? null} />
      <Maths>
        {v.maths.map((l) => (
          <p key={l}>
            <code>{l}</code>
          </p>
        ))}
      </Maths>
    </section>
  );
}

export function OtherCard({ v }: { v: OtherView }) {
  return (
    <section className="card def-card dx-card">
      <div className="sup-top">
        <h3>Your other skills</h3>
        <span className="cf cf-unverified">{CONF_LABEL.unverified}</span>
      </div>
      <p className="def-hint">{v.sub}</p>
      {v.rows.length ? (
        <div className="table-wrap">
          <table className="sup-t dx-stack">
            <thead>
              <tr>
                <th>Skill</th>
                <th>Its own damage</th>
                <th>When</th>
                <th className="n">Damage</th>
                <th>Counted</th>
              </tr>
            </thead>
            <tbody>
              {v.rows.map((r, i) => (
                <tr key={i}>
                  <td>
                    <Name kind={r.kind} name={r.gem} />
                    <small>{r.sub}</small>
                  </td>
                  <td data-l="Its own damage">{r.own}</td>
                  <td data-l="When">{r.when}</td>
                  <td className="n" data-l="Damage">
                    {r.dmg}
                  </td>
                  <td data-l="Counted">
                    <span className={`fx ${r.counted.tone}`}>{r.counted.text}</span>
                    {r.pob ? <span className="dx-pob">Path of Building does not count this</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {v.rows.length ? <p className="dx-legend">{v.legend}</p> : null}
      {v.curses.length ? (
        <>
          <div className="dx-h">Curses on the enemy</div>
          <div className="table-wrap">
            <table className="sup-t dx-stack">
              <thead>
                <tr>
                  <th>Curse</th>
                  <th>What it does</th>
                  <th>Works up to enemy level</th>
                  <th>On this enemy</th>
                </tr>
              </thead>
              <tbody>
                {v.curses.map((c) => (
                  <tr key={c.gem} className={c.off ? 'off' : undefined}>
                    <td>
                      <Name kind="Curse" name={c.gem} />
                      <small>{c.sub}</small>
                    </td>
                    <td data-l="What it does">{c.what}</td>
                    <td data-l="Works up to enemy level">{c.cap}</td>
                    <td data-l="On this enemy">
                      <span className={`fx ${c.status.tone}`}>{c.status.text}</span>
                      {c.extra ? <span className="fx nc">{c.extra}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="dx-legend">{v.cursesNote}</p>
        </>
      ) : null}
    </section>
  );
}

interface PanelProps {
  offence?: Offence;
  set: GemSet | null | undefined;
  pool: ModPool;
  ws: WeaponStats | null;
  cls: string | null;
  off?: OffHand | null;
  skills: SkillData | null;
  level?: number;
  tables?: Record<string, number[]> | null;
  pack?: MechanicsPack | null;
  initialPick?: EnemyPick;
  initialScenario?: Scenario;
}
// Both cards, with the enemy pick and the scenario they share.
export default function OtherPanel(p: PanelProps) {
  const [pick, setPick] = useState<EnemyPick>(() => p.initialPick ?? loadPick());
  const [scenario, setScenario] = useState<Scenario>(p.initialScenario ?? 'one');
  if (!p.offence || !p.set) return null;
  const save = (next: EnemyPick): void => {
    setPick(next);
    savePick(next);
  };
  const flip = (line: string): void => {
    return save({
      ...pick,
      ticks: pick.ticks.includes(line) ? pick.ticks.filter((x) => x !== line) : [...pick.ticks, line],
    });
  };
  const b = makeBasis({
    o: p.offence,
    set: p.set,
    pool: p.pool,
    ticked: loadTicks(),
    pick,
    level: p.level,
    tables: p.tables,
    armourK: armourKOf(p.pack ?? null),
    weapon: p.ws?.damage,
  });
  const a = attackView(
    damageUse(p.offence, p.set).use,
    b,
    { skills: p.skills, ws: p.ws, cls: p.cls, critBonus: critBonusOf(p.pack ?? null), off: p.off },
    scenario,
  );
  const o = otherView(b, !!a);
  const use = damageUse(p.offence, p.set).use;
  // HIT1: only the supports not worked out yet keep a match from being claimed.
  const missing = attackMissing(a ? a.open : [], !!a?.crit);
  const ctx = { level: p.level, tables: p.tables, armourK: armourKOf(p.pack ?? null), picker: true };
  const ck = a ? pobCheck({ o: p.offence, set: p.set, name: use.name, r: a.result, crit: a.crit, hit: a.hit?.chance, missing, ...ctx }) : null;
  return (
    <>
      {a ? (
        <AttackCard
          v={a}
          scenario={scenario}
          onScenario={setScenario}
          onEnemy={(id) => save({ ...pick, enemy: id })}
          check={ck}
          flip={flip}
        />
      ) : null}
      {o.show ? <OtherCard v={o} /> : null}
    </>
  );
}
