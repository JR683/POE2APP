// REC1b: the Recommendations tab. Five sections from the REC1a engine (recommendations.ts) and a skill switcher that works for any skill gem.
import { useEffect, useMemo, useState } from 'react';
import { pickPack, useDefencePacks } from './DefenceView';
import { loadDefence } from './defenceUi';
import type { MechanicsPack } from './defence/types';
import { loadGemSet } from './offence/gemLoader';
import type { GemSet } from './offence/gemLoader';
import { loadTree } from './offence/modPool';
import type { Character } from './pobImport';
import { buildRecommendations, gearStatsForSkill, searchSkills, skillOptions, supportsForSkill, weakestGear } from './recommendations';
import type { Priority, RecCharacter, Recommendations as Recs, SkillOption, StatGroup } from './recommendations';
import { adviceFor, loadAdvisorGame } from './tree/advisorView';
import type { Advice } from './tree/nodeAdvisor';

export const NO_CHAR = 'Import a character on the Character page to see this.';
export const NO_GEMS = 'The gem data is not loaded yet. Download it in Settings if it is missing.';
const GROUPS: [StatGroup, string][] = [['weapon', 'Weapon'], ['jewellery', 'Jewellery'], ['armour', 'Armour']];
const PRI: Record<Priority, string> = { high: 'High', medium: 'Medium', low: 'Low' };
const EMPTY: RecCharacter = { level: 1 };

export interface RecsViewProps {
  character: RecCharacter | null; pack: MechanicsPack | null; set: GemSet | null; advice: Advice | null;
  pick: string | null; query: string; onPick: (name: string | null) => void; onQuery: (q: string) => void;
}

function Pri({ p }: { p: Priority }) {
  return <span className={'rec-pri rec-' + p}>{PRI[p]}</span>;
}
function Note({ text }: { text: string }) {
  return <p className="soon">{text}</p>;
}

export function RecommendationsView({ character, pack, set, advice, pick, query, onPick, onQuery }: RecsViewProps) {
  const c = character ?? EMPTY;
  const skills = useMemo(() => skillOptions(c, set), [c, set]);
  const main = character ? skills.find((s) => s.main)?.name ?? null : null;
  const chosen = pick ?? main ?? undefined;
  const skill = chosen ?? skills[0]?.name ?? null;
  const own = skills.find((s) => s.name === skill && s.source === 'build');
  const rec: Recs = pack
    ? buildRecommendations({ character: c, pack, set, skill: skill ?? undefined, advice })
    : { defence: { gaps: [], note: '' }, gear: weakestGear(c.gear), skills, skill, gearStats: skill ? gearStatsForSkill(set, skill) : null, supports: skill ? supportsForSkill(set, skill, own?.linked ?? []) : null, passives: advice ? { status: advice.status, top: advice.candidates.slice(0, 5) } : null };
  const list = searchSkills(skills, query, 12);
  const switched = skill !== null && main !== null && skill !== main;
  const linkedHere = skills.find((s) => s.name === skill && s.source === 'build');

  const defence = () => {
    if (!character) return <Note text={NO_CHAR} />;
    if (!pack) return <Note text="Loading the defence rules..." />;
    if (rec.defence.note) return <Note text={rec.defence.note} />;
    if (!rec.defence.gaps.length) return <Note text="No defence gaps flagged." />;
    return (
      <ul className="rec-list">
        {rec.defence.gaps.map((g) => (
          <li key={g.id}><Pri p={g.priority} /><b>{g.title}</b><span className="rec-why">{g.why}</span></li>
        ))}
      </ul>
    );
  };
  const gear = () => {
    if (!character) return <Note text={NO_CHAR} />;
    if (!rec.gear.length) return <Note text={character.gear?.length ? 'No weak gear slots flagged.' : 'No worn gear was imported with this character.'} />;
    return (
      <ol className="rec-list">
        {rec.gear.map((g) => (
          <li key={g.slot}><Pri p={g.priority} /><b>{g.slot}</b> {g.item}<span className="rec-why">{g.reasons.join('; ')}</span></li>
        ))}
      </ol>
    );
  };
  const stats = () => {
    const gs = rec.gearStats;
    if (!set) return <Note text={NO_GEMS} />;
    if (!skill || !gs) return <Note text="Pick a skill below." />;
    if (!gs.found) return <Note text={'No gem data for ' + skill + '.'} />;
    return (
      <>
        <p className="rec-tags">{gs.tags.join(', ')}</p>
        {GROUPS.map(([id, label]) => {
          const rows = gs.stats.filter((s) => s.group === id);
          return rows.length ? (
            <div key={id}>
              <h4>{label}</h4>
              <ul className="rec-list">
                {rows.map((s) => (
                  <li key={s.stat}><Pri p={s.priority} /><b>{s.stat}</b><span className="rec-why">{s.why}</span></li>
                ))}
              </ul>
            </div>
          ) : null;
        })}
      </>
    );
  };
  const supports = () => {
    const sp = rec.supports;
    if (!set) return <Note text={NO_GEMS} />;
    if (!skill || !sp) return <Note text="Pick a skill below." />;
    if (!sp.found) return <Note text={'No gem data for ' + skill + '.'} />;
    return (
      <>
        {sp.issues.length ? (
          <ul className="rec-list rec-issues">
            {sp.issues.map((i) => <li key={i.name}><b>{i.name}</b>: {i.issue}</li>)}
          </ul>
        ) : null}
        <p className="soon">{sp.fitCount} support(s) fit {skill}; the best {sp.picks.length} are listed.</p>
        <ul className="rec-list">
          {sp.picks.map((p) => (
            <li key={p.name}><Pri p={p.priority} /><b>{p.name}</b>{p.linked ? <span className="chip chip-ok">linked</span> : null}<span className="rec-why">{p.does}</span></li>
          ))}
        </ul>
      </>
    );
  };
  const passives = () => {
    if (!character) return <Note text={NO_CHAR} />;
    const p = rec.passives;
    if (!p) return <Note text="Loading the passive advice..." />;
    if (p.status !== 'ok') return <Note text="No passive advice for this character yet (the Node Advisor needs its tree and a main skill it can work out)." />;
    if (!p.top.length) return <Note text="No passive nodes to suggest." />;
    return (
      <ol className="rec-list">
        {p.top.map((n) => (
          <li key={n.id}><b>{n.name}</b><span className="rec-why">{n.reason}</span></li>
        ))}
      </ol>
    );
  };

  return (
    <div className="rec">
      <section className="card">
        <h2>Recommendations</h2>
        <p className="soon">What to upgrade next. Pick any skill to see the gear stats and supports for it.</p>
      </section>
      <section className="card rec-pick">
        <h3>Skill</h3>
        <p className="rec-cur">Showing: <b>{skill ?? 'none'}</b>{main && skill === main ? ' (your main skill)' : ''}{linkedHere ? ', linked supports: ' + (linkedHere.linked.join(', ') || 'none') : ''}</p>
        <div className="rec-bar">
          <input className="gm-in" type="search" aria-label="Search skills" placeholder="name or tag" value={query} onChange={(e) => onQuery(e.target.value)} />
          {switched ? <button type="button" className="off-btn" onClick={() => onPick(null)}>Reset to main skill</button> : null}
        </div>
        {list.length ? (
          <ul className="rec-opts">
            {list.map((o: SkillOption) => (
              <li key={o.name}><button type="button" className={o.name === skill ? 'chip on' : 'chip'} aria-pressed={o.name === skill} onClick={() => onPick(o.name)}>{o.name}</button> <small>{o.sub}</small></li>
            ))}
          </ul>
        ) : <Note text={set ? 'No skill matches.' : NO_GEMS} />}
      </section>
      <div className="rec-grid">
        <section className="card"><h3>Defence Gaps</h3>{defence()}</section>
        <section className="card"><h3>Weakest Gear Slots</h3>{gear()}</section>
        <section className="card"><h3>Gear Stats to Look For{skill ? ': ' + skill : ''}</h3>{stats()}</section>
        <section className="card"><h3>Compatible Supports{skill ? ': ' + skill : ''}</h3>{supports()}</section>
        <section className="card"><h3>Top Passive Nodes</h3>{passives()}</section>
      </div>
    </div>
  );
}

export default function Recommendations({ character }: { character: Character | null }) {
  const packs = useDefencePacks();
  const [set, setSet] = useState<GemSet | null>(null);
  const [advice, setAdvice] = useState<Advice | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    let live = true;
    loadGemSet().then((s) => { if (live) setSet(s); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  useEffect(() => {
    setAdvice(null);
    if (!character) return;
    let live = true;
    Promise.all([loadAdvisorGame(), loadTree()]).then(([g, tree]) => {
      if (!live) return;
      setAdvice(tree ? adviceFor(character, tree, g, { maxPoints: 5 }).advice : { status: 'no-tree', base: 0, candidates: [], reached: 0 });
    }).catch(() => undefined);
    return () => { live = false; };
  }, [character]);
  const pack = packs ? pickPack(packs, loadDefence().packId)?.pack ?? null : null;
  return <RecommendationsView character={character as RecCharacter | null} pack={pack} set={set} advice={advice} pick={pick} query={query} onPick={setPick} onQuery={setQuery} />;
}
