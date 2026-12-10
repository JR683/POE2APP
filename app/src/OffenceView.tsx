// O4: the Offence tab (option A). Everything on it comes from buildOffenceView in offence/view.ts; nothing is worked out here.
import { Fragment, useEffect, useState } from 'react';
import type { PackSet } from './defence/packLoader';
import type { Confidence } from './defence/types';
import { Maths } from './DefenceParts';
import { pickPack, useDefencePacks } from './DefenceView';
import { CONF_LABEL, loadDefence } from './defenceUi';
import { loadGameIndex } from './gameDataLib';
import type { GameIndex, ItemBase } from './gameDataLib';
import { loadBases } from './offence/bases';
import type { Offence } from './offence/skills';
import { buildOffenceView } from './offence/view';
import type { MainView, SkillRow, WeaponView } from './offence/view';

interface GameData { bases: ItemBase[]; index: GameIndex | null }
let gameOnce: Promise<GameData> | null = null;
// Our own saved game data, once per page load.
function useGameData(): GameData | null {
  const [g, setG] = useState<GameData | null>(null);
  useEffect(() => {
    let alive = true;
    gameOnce ??= Promise.all([loadBases(), loadGameIndex()]).then(([bases, index]) => ({ bases, index }));
    gameOnce.then((d) => alive && setG(d));
    return () => {
      alive = false;
    };
  }, []);
  return g;
}

function Lead({ text }: { text: string }) {
  const i = text.indexOf('. ');
  if (i < 0) return <>{text}</>;
  const rest = text.slice(i + 1);
  const m = /^([\s\S]*average hit is )([\d,]+(?:\.\d+)?)([\s\S]*)$/.exec(rest);
  return <><b>{text.slice(0, i + 1)}</b>{m ? <>{m[1]}<b>{m[2]}</b>{m[3]}</> : rest}</>;
}

function MainCard({ m }: { m: MainView }) {
  return (
    <section className="card def-card">
      <h3>{m.status === 'no-data' ? 'Main skill' : `Main skill: ${m.name}`} <span className="cf cf-derived" title="Numbers exported by Path of Building">{m.chip}</span></h3>
      {m.level > 0 ? <p className="def-hint">Level {m.level}{m.supports.length ? ` · ${m.supports.join(', ')}` : ''}</p> : null}
      {m.reason ? <div className="off-zero"><Lead text={m.reason} /></div> : (
        <div className="tiles off-tiles">
          {m.tiles.map((t) => <div className="tile" key={t.label}><div className="k">{t.label}</div><div className="big">{t.value}</div><small>{t.sub}</small></div>)}
        </div>
      )}
      {m.status === 'no-data' ? null : (
        <Maths>
          {m.checks.length ? m.checks.map((c) => (
            <p key={c.text}><code>{c.text}</code> <span className={c.ok ? 'cf cf-confirmed' : 'cf cf-unverified'}>{c.ok ? '✓ Adds up' : '✗ Does not add up'}</span></p>
          )) : <p>Nothing to add up: Path of Building exported 0 for Total, Combined and Full DPS.</p>}
        </Maths>
      )}
    </section>
  );
}

function WeaponCard({ w }: { w: WeaponView }) {
  const conf = (Object.keys(CONF_LABEL) as Confidence[]).find((k) => CONF_LABEL[k] === w.chip);
  return (
    <section className="card def-card">
      <h3>{w.title} {conf ? <span className={`cf cf-${conf}`}>{w.chip}</span> : null}</h3>
      {w.sub ? <p className="def-hint">{w.sub}</p> : null}
      {w.kind !== 'ok' ? <div className="off-zero"><b>Weapon DPS: not worked out.</b> {w.reason}</div> : (
        <>
          <dl className="kv kvr">{w.rows.map((r) => <Fragment key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></Fragment>)}</dl>
          <div className="sum">{w.tiles.map((t) => <div key={t.label}><small>{t.label}</small><b>{t.value}</b></div>)}</div>
          <p className="def-hint">{w.note}</p>
          <Maths>
            {w.maths.map((l) => <p key={l}><code>{l}</code></p>)}
            {w.bonded.length ? <p className="def-hint">Bonded lines, not counted: {w.bonded.join('; ')}</p> : null}
            {w.notCounted.length ? <p className="def-hint">Not counted: {w.notCounted.join('; ')}</p> : null}
          </Maths>
        </>
      )}
    </section>
  );
}

function Skills({ rows }: { rows: SkillRow[] }) {
  return (
    <section className="card def-card">
      <h3>Skills in this build</h3>
      {rows.length ? (
        <div className="table-wrap">
          <table className="def-t off-g">
            <thead><tr><th>Skill</th><th className="r">Level</th><th className="off-sup">Supports</th></tr></thead>
            <tbody>
              {rows.map((g, i) => {
                const sup = g.supports.join(', ') || 'none';
                return (
                  <tr key={i} className={g.main ? 'main' : undefined}>
                    <td><b>{g.name}</b>{g.main ? <small className="muted"> main skill</small> : null}<small className="off-under">{sup}</small></td>
                    <td className="r">{g.level}</td>
                    <td className="off-sup"><small className="muted">{sup}</small></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="muted">No skills were found in this build.</p>}
      <p className="def-hint">Only the main skill has numbers in the Path of Building export. Gem data for working out the others is not in the app yet.</p>
    </section>
  );
}

interface BodyProps { character: { offence?: Offence } | null; set: PackSet | null; game: GameData | null; packId?: string | null }
// Everything the tab shows, from props only, so tests can render it without fetch.
export function OffenceBody({ character, set, game, packId = null }: BodyProps) {
  if (!character) return <div className="def"><section className="card def-card"><h3>Offence</h3><p className="muted">Import your character on the Stats &amp; import tab first.</p></section></div>;
  if (!set || !game) return <div className="def"><section className="card def-card"><h3>Offence</h3><p className="muted">Loading the rule packs and game data…</p></section></div>;
  const v = buildOffenceView(character, game.bases, game.index, pickPack(set, packId)?.pack ?? null);
  return (
    <div className="def">
      <div className="def-grid def-a1"><MainCard m={v.main} /><WeaponCard w={v.weapon} /></div>
      <div className="def-grid def-a1">
        <Skills rows={v.skills} />
        <section className="card def-card">
          <h3>Not worked out yet</h3>
          <ul className="todo">{v.notWorkedOut.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}

export default function OffenceView({ character }: { character: { offence?: Offence } | null }) {
  const set = useDefencePacks();
  const game = useGameData();
  return <OffenceBody character={character} set={set} game={game} packId={loadDefence().packId} />;
}
