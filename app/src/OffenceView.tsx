// O4: the Offence tab (option A). Everything on it comes from buildOffenceView in offence/view.ts; nothing is worked out here.
import { Fragment, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PackSet } from './defence/packLoader';
import type { Confidence } from './defence/types';
import { Maths } from './DefenceParts';
import { pickPack, useDefencePacks } from './DefenceView';
import { CONF_LABEL, loadDefence } from './defenceUi';
import { loadGameIndex } from './gameDataLib';
import type { GameIndex, ItemBase } from './gameDataLib';
import { loadBases } from './offence/bases';
import type { Offence } from './offence/skills';
import { buildAltView } from './offence/altView';
import type { AltItem, AltView } from './offence/altView';
import { loadSkills, weaponOf } from './offence/skillMaths';
import { offHandOf } from './offence/dualWield';
import { itemSkillRows } from './offence/itemSkillsView';
import ItemSkillsCard from './ItemSkillsCard';
import SupportsCard from './offence/SupportsCard';
import { loadGemSet } from './offence/gemLoader';
import SourcesCard from './offence/SourcesCard';
import ManualSkillPicker from './ManualSkillPicker';
import { buildModPool, loadTicks, loadTree } from './offence/modPool';
import OtherPanel from './offence/OtherCards';
import GemChecks from './offence/GemChecksCard';
import DotCard from './offence/DotMinionCards'; // DX6b: draws the Damage over time card, then the Minion card
import MainPickCard, { PickNote, PickedCard } from './offence/MainPickCard';
import { choicesOf, loadMainPick, notWorked, pickedOffence, resolvePick, saveMainPick, saveOf } from './offence/mainPick';
import type { MainSave } from './offence/mainPick';
import { armourKOf, loadPick, loadTables } from './offence/enemyPick';
import { critBonusOf } from './offence/crit';
import { appSummary, asAltItem } from './offence/summary9';
import { GemHint } from './GemHint';
import type { AppSummary } from './offence/summary9';
import { loadModTable } from './modLinesLib';
import type { ModTable } from './modLinesLib';
import type { CharacterTree, TreeData } from './treeDataLib';
import type { GearItem } from './gear';
import type { GemSet } from './offence/gemLoader';
import type { SkillData } from './skillDataLib';
import { buildOffenceView } from './offence/view';
import type { MainView, SkillRow, WeaponView } from './offence/view';

interface GameData { bases: ItemBase[]; index: GameIndex | null; skills?: SkillData | null; gems?: GemSet | null; tree?: TreeData | null; mods?: ModTable | null; tables?: Record<string, number[]> | null }
let gameOnce: Promise<GameData> | null = null;
// Our own saved game data, once per page load.
function useGameData(): GameData | null {
  const [g, setG] = useState<GameData | null>(null);
  useEffect(() => {
    let alive = true;
    gameOnce ??= Promise.all([loadBases(), loadGameIndex(), loadSkills(), loadGemSet(), loadTree(), loadModTable(), loadTables()]).then(([bases, index, skills, gems, tree, mods, tables]) => ({ bases, index, skills, gems, tree, mods, tables }));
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

function MainCard({ m: pob, offer, picker, note, dim, app }: { m: MainView; offer?: ReactNode; picker?: ReactNode; note?: ReactNode; dim?: boolean; app?: AppSummary | null }) {
  const own = app && app.status === 'app' ? app : null;
  const m: MainView = own ? { ...pob, name: own.skill, level: own.level, supports: own.supports, chip: 'POE2APP estimate', status: 'worked', reason: null, tiles: own.tiles } : pob;
  return (
    <section className="card def-card">
      <h3 className={picker ? 'ms-h3' : undefined}>{m.status === 'no-data' ? 'Main skill' : `Main skill: ${m.name}`} <span className={own ? 'cf cf-unverified' : 'cf cf-derived'} title={own ? 'Worked out by POE2APP, not exported by Path of Building' : 'Numbers exported by Path of Building'}>{m.chip}</span>{picker}</h3>
      {m.level > 0 ? <p className="def-hint">Level {m.level}{m.supports.length ? ` · ${m.supports.join(', ')}` : ''}</p> : null}
      {m.reason ? <div className={dim ? 'off-zero ms-dim' : 'off-zero'}><Lead text={m.reason} /></div> : (
        <div className={dim ? 'tiles off-tiles ms-dim' : 'tiles off-tiles'}>
          {m.tiles.map((t) => <div className="tile" key={t.label}><div className="k">{t.label}</div><div className="big">{t.value}</div><small>{t.sub}</small></div>)}
        </div>
      )}
      {own ? <p className="def-hint">{own.note}</p> : null}
      {app && app.status === 'none' ? <p className="def-hint">{app.reason}</p> : null}
      {note}
      {dim ? null : offer}
      {m.status === 'no-data' ? null : (
        <Maths>
          {m.checks.length ? m.checks.map((c) => (
            <p key={c.text}><code>{c.text}</code> <span className={c.ok ? 'cf cf-confirmed' : 'cf cf-unverified'}>{c.ok ? '✓ Adds up' : '✗ Does not add up'}</span></p>
          )) : own ? own.maths.map((l) => <p key={l}><code>{l}</code></p>) : <p>Nothing to add up: Path of Building exported 0 for Total, Combined and Full DPS.</p>}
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

function Skills({ rows, children }: { rows: SkillRow[]; children?: ReactNode }) {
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
      {children}
      <p className="def-hint">Only the main skill has numbers in the Path of Building export. When it exported 0, the main skill card offers the weapon attacks above, worked out here from skill and weapon only.</p>
    </section>
  );
}

function AltOffer({ alt, onPick }: { alt: AltView; onPick: (name: string) => void }) {
  if (alt.status === 'none') return null;
  if (alt.status !== 'offer') return <p className="def-hint">{alt.reason}</p>;
  return (
    <div className="off-alt">
      <p>You can switch to a damaging skill from your build. The app works out its numbers from the game's skill data and your weapon:</p>
      <div className="off-btns">
        {alt.items.map((i) => <button type="button" className="off-btn" key={i.name} onClick={() => onPick(i.name)}>{i.name} · {i.tiles[2].value} DPS</button>)}
      </div>
    </div>
  );
}

function AltCard({ a, onBack }: { a: AltItem; onBack: () => void }) {
  return (
    <section className="card def-card">
      <h3>Skill worked out here: {a.name} <span className="cf cf-unverified" title="Worked out by POE2APP, not exported by Path of Building">{a.chip}</span></h3>
      <p className="def-hint">{a.sub}</p>
      <div className="tiles off-tiles off-tiles3">
        {a.tiles.map((t) => <div className="tile" key={t.label}><div className="k">{t.label}</div><div className="big">{t.value}</div><small>{t.sub}</small></div>)}
      </div>
      <p className="def-hint">{a.note} {a.notCounted}</p>
      <Maths>{a.maths.map((l) => <p key={l}><code>{l}</code></p>)}</Maths>
      <button type="button" className="off-btn quiet" onClick={onBack}>Back to Path of Building's main skill</button>
    </section>
  );
}

type OffenceChar = { offence?: Offence; tree?: CharacterTree; gear?: GearItem[]; level?: number; className?: string; ascendancy?: string };
interface BodyProps { character: OffenceChar | null; set: PackSet | null; game: GameData | null; packId?: string | null; initialPick?: string | null; initialMain?: MainSave | null }
// Everything the tab shows, from props only, so tests can render it without fetch.
export function OffenceBody({ character: base, set, game, packId = null, initialPick = null, initialMain }: BodyProps) {
  const [pick, setPick] = useState<string | null>(initialPick);
  // MS1: the skill picked in Show skill, saved in this browser only. A saved skill the import no longer has is cleared.
  const [saved, setSaved] = useState<MainSave | null>(() => (initialMain !== undefined ? initialMain : loadMainPick()));
  const res = resolvePick(base?.offence, saved);
  useEffect(() => {
    if (res.stale) saveMainPick(null);
  }, [res.stale]);
  if (!base) return <div className="def"><section className="card def-card"><h3>Offence</h3><p className="muted">Import your character on the Stats &amp; import tab first.</p></section></div>;
  if (!set || !game) return <div className="def"><section className="card def-card"><h3>Offence</h3><p className="muted">Loading the rule packs and game data…</p></section></div>;
  const pack = pickPack(set, packId)?.pack ?? null;
  const v = buildOffenceView(base, game.bases, game.index, pack);
  const o1 = base.offence;
  const o2 = o1 ? pickedOffence(o1, res.index, base.gear) : o1;
  const picked = !!o1 && o2 !== o1;
  // From here on, character is the import as the cards read it: the picked skill is the main skill, with its weapon set.
  const character = picked ? { ...base, offence: o2 } : base;
  const wv = picked ? buildOffenceView(character, game.bases, game.index, pack).weapon : v.weapon;
  const choices = choicesOf(o1);
  const pobAt = (o1?.main ?? 1) - 1;
  const pobName = o1?.groups[pobAt]?.name ?? '';
  const choose = (index: number | null) => {
    const g = index === null || index === pobAt ? undefined : o1?.groups[index];
    const next = g ? saveOf(g) : null;
    saveMainPick(next);
    setSaved(next);
  };
  // SK1b: a main skill picked in the app is worked out from the skill and weapon.
  const mainG = o1?.groups[(o1.main ?? 1) - 1];
  const manual = mainG?.source === 'manual' && !picked;
  const alt = buildAltView(manual ? { ...v.main, status: 'not-worked-out' } : v.main, manual && o1 ? { ...base, offence: { ...o1, main: 0 } } : base, game.bases, game.index, pack, game.skills ?? null);
    const ws = weaponOf(character.offence, game.bases, game.index, pack);
  const cls = game.bases.find((b) => b.name === character.offence?.weapon?.base)?.itemClass ?? null;
  const off = offHandOf(character.offence, game.bases, game.index, pack); // O8c
  const pool = buildModPool({ ...character, weaponClass: cls, dual: !!off }, game.tree ?? null, game.mods ?? null);
  const bad = picked ? notWorked(o2, game.gems, game.skills, ws, cls) : null;
  const picker = choices.length ? <MainPickCard choices={choices} current={res.index ?? pobAt} onPick={choose} /> : null;
  const note = <PickNote shown={picked ? (o2?.groups[(o2?.main ?? 1) - 1]?.name ?? null) : null} pob={pobName} stale={res.stale} onBack={() => choose(null)} />;
  const found = alt.items.find((i) => i.name === (pick ?? (manual ? mainG?.name : null))) ?? null;
  const sIn = { offence: character.offence, set: game.gems, pool, ws, cls, off, skills: game.skills ?? null, level: character.level, tables: game.tables, pack, pick: loadPick(), ticked: loadTicks() };
  // KI1: a main skill picked in the app gets the full numbers (passive tree, gear, off hand), not skill and weapon only.
  const chosen = found && manual && !pick ? asAltItem(found, appSummary({ ...v.main, name: found.name }, { ...sIn, manual: true })) : found;
  const app = picked || manual || chosen ? null : appSummary(v.main, sIn);
  const itemRows = itemSkillRows(character.offence, game.skills ?? null);
  return (
    <div className="def">
      <div className="def-grid def-a1">{chosen ? <AltCard a={chosen} onBack={() => setPick('')} /> : <MainCard m={v.main} offer={app && app.status === 'app' && alt.status !== 'offer' ? null : <AltOffer alt={alt} onPick={setPick} />} picker={picker} note={note} dim={picked} app={app} />}<WeaponCard w={wv} /></div>
      {bad ? <PickedCard name={o2?.groups[(o2?.main ?? 1) - 1]?.name ?? ''} why={bad} /> : <SupportsCard offence={character.offence} set={game.gems} check={{ level: character.level, tables: game.tables, armourK: armourKOf(pack) }} />}
      <OtherPanel offence={character.offence} set={game.gems} pool={pool} ws={ws} cls={cls} off={off} skills={game.skills ?? null} level={character.level} tables={game.tables} pack={pack} />
      {bad ? null : <DotCard offence={character.offence} set={game.gems} pool={pool} ws={ws} cls={cls} skills={game.skills ?? null} level={character.level} tables={game.tables} pack={pack} />}
      {bad ? null : <SourcesCard character={{ ...character, weaponClass: cls }} set={game.gems} tree={game.tree} table={game.mods} ws={ws} skills={game.skills ?? null} critBase={critBonusOf(pack)}>
        <GemChecks offence={character.offence} set={game.gems} pool={pool} ws={ws} cls={cls} skills={game.skills ?? null} level={character.level} tables={game.tables} pack={pack} />
      </SourcesCard>}
      <ItemSkillsCard rows={itemRows} />
      <div className="def-grid def-a1">
        <Skills rows={v.skills}>
          <GemHint offence={character.offence} here />
          {base.className ? <ManualSkillPicker character={{ className: base.className, ascendancy: base.ascendancy ?? '', level: base.level ?? 1 }} set={game.gems ?? null} /> : null}
        </Skills>
        <section className="card def-card">
          <h3>Not worked out yet</h3>
          <ul className="todo">{v.notWorkedOut.map((t) => <li key={t}>{t}</li>)}</ul>
        </section>
      </div>
    </div>
  );
}

import { brokenCharacter } from './offence/fba';
import { weakCharacter } from './offence/critw';
export default function OffenceView({ character }: { character: OffenceChar | null }) {
  const set = useDefencePacks();
  const game = useGameData();
  const packId = loadDefence().packId;
  const pack = set ? (pickPack(set, packId)?.pack ?? null) : null;
  const shown = weakCharacter(brokenCharacter(character, pack), pack);
  return <OffenceBody character={shown} set={set} game={game} packId={packId} />;
}
