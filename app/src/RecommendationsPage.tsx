// REC1b: the Recommendations tab. Five sections from the REC1a engine (recommendations.ts) and a skill switcher that works for any skill gem.
import { useEffect, useMemo, useState } from 'react';
import { pickPack, useDefencePacks } from './DefenceView';
import { loadGlog } from './gameLogLib';
import type { Zone } from './gameLogLib';
import { cleanTags, equippedGems, gapTip, gearTip, slotStats, stageFor, supportRows } from './recAdvice';
import { loadDefence } from './defenceUi';
import type { MechanicsPack } from './defence/types';
import { loadGemSet } from './offence/gemLoader';
import type { GemSet } from './offence/gemLoader';
import { loadTree } from './offence/modPool';
import type { Character } from './pobImport';
import { buildRecommendations, gearStatsForSkill, searchSkills, skillOptions, supportsForSkill, uniquesKept, weakestGear } from './recommendations';
import type { Priority, RecCharacter, Recommendations as Recs, SkillOption } from './recommendations';
import { defaultSkill, weaponKind } from './recommendationsFallback';
import ManualSkillPicker from './ManualSkillPicker';
import { REC_SECTIONS, isWeakSlot, pickSlots, shortSlot } from './recLayoutLib';
import type { SlotGroup } from './recAdvice';
import { adviceFor, loadAdvisorGame } from './tree/advisorView';
import type { Advice } from './tree/nodeAdvisor';

export const NO_CHAR = 'Import a character on the Character page to see this.';
export const NO_GEMS = 'The gem data is not loaded yet. Download it in Settings if it is missing.';
const PRI: Record<Priority, string> = { high: 'High', medium: 'Medium', low: 'Low' };
const EMPTY: RecCharacter = { level: 1 };

export interface RecsViewProps {
  character: RecCharacter | null; pack: MechanicsPack | null; set: GemSet | null; advice: Advice | null;
  pick: string | null; query: string; onPick: (name: string | null) => void; onQuery: (q: string) => void;
  log?: { zone: Zone | null; level: number | null } | null;
  picking?: boolean;
}

function Pri({ p }: { p: Priority }) {
  return <span className={'rec-pri rec-' + p}>{PRI[p]}</span>;
}
function Note({ text }: { text: string }) {
  return <p className="soon">{text}</p>;
}
function How({ title, steps }: { title: string; steps: string[] }) {
  return (
    <div className="rec-how">
      <span>{title}</span>
      <ul>{steps.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>
  );
}

// REC3: the jump bar at the top; each button scrolls to its section.
export function JumpBar() {
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <nav className="rec-jump" aria-label="Recommendation sections">
      {REC_SECTIONS.map((s) => <button key={s.id} type="button" className="rec-jlink" data-target={s.id} onClick={() => go(s.id)}>{s.label}</button>)}
    </nav>
  );
}
// REC3: the slot filter pills; a dot marks a slot that is among the weakest.
export function SlotPills({ groups, sel, weak, onSel }: { groups: SlotGroup[]; sel: string; weak: string[]; onSel: (s: string) => void }) {
  return (
    <div className="rec-pills" role="group" aria-label="Gear slot">
      <button type="button" className="rec-pill" aria-pressed={sel === 'all'} onClick={() => onSel('all')}>All slots</button>
      {groups.map((g) => {
        const w = isWeakSlot(g.slot, weak);
        return (
          <button key={g.slot} type="button" className={w ? 'rec-pill rec-weak' : 'rec-pill'} aria-pressed={sel === g.slot} title={w ? 'One of your weakest gear slots' : undefined} onClick={() => onSel(g.slot)}>
            {shortSlot(g.slot)}{w ? <i className="rec-dot" /> : null}
          </button>
        );
      })}
    </div>
  );
}

export function RecommendationsView({ character, pack, set, advice, pick, query, onPick, onQuery, log, picking = false }: RecsViewProps) {
  const [picker, setPicker] = useState(picking);
  const [slot, setSlot] = useState('all');
  const id = character as { className?: string; ascendancy?: string } | null;
  const c = character ?? EMPTY;
  const stage = stageFor(c.level || 1, log);
  const eq = equippedGems(character, set);
  const wk = character ? weaponKind(character) : null;
  const skills = useMemo(() => skillOptions(c, set), [c, set]);
  const dflt = defaultSkill(character, set, skills);
  const main = dflt.source === 'none' ? null : dflt.skill;
  const chosen = pick ?? main ?? undefined;
  const skill = chosen ?? skills[0]?.name ?? null;
  const own = skills.find((s) => s.name === skill && s.source === 'build');
  const rec: Recs = pack
    ? buildRecommendations({ character: c, pack, set, skill: skill ?? undefined, advice })
    : { defence: { gaps: [], note: '' }, gear: weakestGear(c.gear), skills, skill, gearStats: skill ? gearStatsForSkill(set, skill) : null, supports: skill ? supportsForSkill(set, skill, own?.linked ?? []) : null, passives: advice ? { status: advice.status, top: advice.candidates.slice(0, 5) } : null };
  const list = searchSkills(skills, query, skills.length);
  const weaponNote = pick === null && dflt.source !== 'main' && dflt.source !== 'build' ? dflt.note : null;
  const options = skill && !list.some((o) => o.name === skill) ? [...list, ...skills.filter((o) => o.name === skill)] : list;
  const switched = skill !== null && main !== null && skill !== main;
  const linkedHere = skills.find((s) => s.name === skill && s.source === 'build');

  const defence = () => {
    if (!character) return <Note text={NO_CHAR} />;
    if (!pack) return <Note text="Loading the defence rules..." />;
    if (rec.defence.note) return <Note text={rec.defence.note} />;
    if (!rec.defence.gaps.length) return <Note text="No defence gaps flagged." />;
    return (
      <ul className="rec-list">
        {rec.defence.gaps.map((g) => {
          const t = gapTip(g, stage);
          return (
            <li key={g.id}>
              <Pri p={g.priority} /><b>{g.title}</b>
              {g.id.startsWith('res-') ? <span className={t.onTrack ? 'chip chip-ok' : 'chip rec-below'}>{t.onTrack ? 'On track for ' : 'Below target for '}{stage.label}</span> : null}
              <span className="rec-why">{t.why}</span>
              <How title="How to close the gap" steps={t.how} />
            </li>
          );
        })}
      </ul>
    );
  };
  const gear = () => {
    if (!character) return <Note text={NO_CHAR} />;
    const kept = uniquesKept(character.gear); // H7
    const keptNote = kept.length ? <Note text={'Uniques are not judged like rares, because each is worn for its own effect: ' + kept.map((u) => u.item + ' (' + u.slot + ')').join(', ') + '.'} /> : null;
    if (!rec.gear.length) return <><Note text={character.gear?.length ? 'No weak gear slots flagged.' : 'No worn gear was imported with this character.'} />{keptNote}</>;
    return (
      <>
      <ol className="rec-list">
        {rec.gear.map((g) => {
          const t = gearTip(g, stage);
          return (
            <li key={g.slot}>
              <Pri p={g.priority} /><b className="rec-wslot">{g.slot}:</b> <span className="rec-witem">{g.item}</span>
              <span className="rec-why">{t.why}</span>
              <How title="How to upgrade" steps={t.how} />
            </li>
          );
        })}
      </ol>
      {keptNote}
      </>
    );
  };
  const stats = () => {
    const gs = rec.gearStats;
    if (!set) return <Note text={NO_GEMS} />;
    if (!skill || !gs) return <Note text="Pick a skill below." />;
    if (!gs.found) return <Note text={'No gem data for ' + skill + '.'} />;
    const tags = cleanTags(set, skill);
    const all = slotStats(character, gs, stage);
    const view = pickSlots(all, slot);
    return (
      <>
        <p className="rec-tags">{(tags.length ? tags : gs.tags).join(', ')}</p>
        <p className="rec-stage">Getting gear in {stage.label}: {stage.get}</p>
        <SlotPills groups={all} sel={view.sel} weak={rec.gear.map((x) => x.slot)} onSel={setSlot} />
        <div className={view.sel === 'all' ? 'rec-slots' : 'rec-slots one'}>
        {view.shown.map((g) => (
          <div key={g.slot} className="rec-slot">
            <h4>{g.slot}</h4>
            <span className="rec-why">{g.why}</span>
            <ul className="rec-list">
              {g.stats.map((x) => (
                <li key={x.stat}><Pri p={x.priority} /><b>{x.stat}</b><span className="rec-why">{x.why}</span></li>
              ))}
            </ul>
            {g.how ? <p className="rec-tip">How to get it: {g.how}</p> : null}
          </div>
        ))}
        </div>
      </>
    );
  };
  const supports = () => {
    const sp = rec.supports;
    if (!set) return <Note text={NO_GEMS} />;
    if (!skill || !sp) return <Note text="Pick a skill below." />;
    if (!sp.found) return <Note text={'No gem data for ' + skill + '.'} />;
    const rows = supportRows(sp, set, eq, stage);
    return (
      <>
        {sp.issues.length ? (
          <ul className="rec-list rec-issues">
            {sp.issues.map((i) => <li key={i.name}><b>{i.name}</b>: {i.issue}</li>)}
          </ul>
        ) : null}
        <p className="soon">{sp.fitCount} support(s) fit {skill}; the best {rows.length} are listed, one tier each.</p>
        <ul className="rec-list">
          {rows.map((p) => (
            <li key={p.name}>
              <Pri p={p.priority} /><b>{p.name}</b>{p.equipped ? <span className="chip chip-ok">Already equipped</span> : null}
              <span className="rec-why">{p.does}</span>
              <span className="rec-fit">Why it fits: {p.why}</span>
              <span className="rec-tip">How to get it: {p.how}</span>
            </li>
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
      <section className="card rec-ctx">
        <p><b>Level {c.level || '?'}</b> | {stage.label} ({stage.source === 'log' ? 'from Game Log: ' + stage.zone : 'from level'}) | Weapon: {wk ? wk.item + ' (' + wk.kind.kind + ')' : 'none found'}</p>
        {eq.skills.some((x) => x.active) ? (
          <ul className="rec-gems">
            {eq.skills.filter((x) => x.active).map((x) => <li key={x.name}><b>{x.name}</b>: {x.supports.length ? x.supports.join(', ') : 'no supports linked'}</li>)}
          </ul>
        ) : null}
        <p className="rec-hint">{eq.note}</p>
        {character ? <button type="button" className="off-btn sk-toggle" aria-expanded={picker} onClick={() => setPicker(!picker)}>{picker ? 'Close the skill picker' : '+ Pick my skills & supports'}</button> : null}
        {character && picker ? <ManualSkillPicker character={{ className: id?.className ?? '', ascendancy: id?.ascendancy ?? '', level: c.level || 1 }} set={set} /> : null}
      </section>
      <section className="card rec-pick">
        <h3>Skill</h3>
        <p className="rec-cur">Showing: <b>{skill ?? 'none'}</b>{dflt.source === 'main' && skill === main ? ' (your main skill)' : ''}{dflt.source === 'build' && skill === main ? ' (your first imported skill)' : ''}{dflt.source === 'weapon' && skill === main ? ' (matched from your equipped weapon)' : ''}{linkedHere ? ', linked supports: ' + (linkedHere.linked.join(', ') || 'none') : ''}</p>
        {weaponNote ? <p className="rec-note">{weaponNote}</p> : null}
        {dflt.yourSkills.length ? (
          <div className="rec-bar rec-yours">
            <span>Your Skills:</span>
            {dflt.yourSkills.map((n) => (
              <button key={n} type="button" className={n === skill ? 'chip on' : 'chip'} aria-pressed={n === skill} onClick={() => onPick(n)}>{n}</button>
            ))}
          </div>
        ) : null}
        <div className="rec-bar">
          <input className="gm-in" type="search" aria-label="Search skills" placeholder="name or tag" value={query} onChange={(e) => onQuery(e.target.value)} />
          <select className="rec-select" aria-label="Skill" value={skill ?? ''} onChange={(e) => onPick(e.target.value)}>
            {options.map((o: SkillOption) => <option key={o.name} value={o.name}>{o.name}</option>)}
          </select>
          {switched ? <button type="button" className="off-btn" onClick={() => onPick(null)}>Reset to main skill</button> : null}
        </div>
        {list.length ? <p className="rec-hint">{list.length} skill(s) in the list.</p> : <Note text={set ? 'No skill matches.' : NO_GEMS} />}
      </section>
      <JumpBar />
      <div className="rec-grid">
        <section id="rec-gaps" className="card rec-sec"><h3>Defence Gaps</h3>{defence()}</section>
        <section id="rec-weakest" className="card rec-sec"><h3>Weakest Gear Slots</h3>{gear()}</section>
      </div>
      <section id="rec-gear" className="card rec-sec"><h3>Gear Stats to Look For{skill ? ': ' + skill : ''}</h3>{stats()}</section>
      <div className="rec-grid">
        <section id="rec-supports" className="card rec-sec"><h3>Compatible Supports{skill ? ': ' + skill : ''}</h3>{supports()}</section>
        <section id="rec-passives" className="card rec-sec"><h3>Top Passive Nodes</h3>{passives()}</section>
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
  const g = useMemo(() => loadGlog(), []);
  return <RecommendationsView character={character as RecCharacter | null} pack={pack} set={set} advice={advice} pick={pick} query={query} onPick={setPick} onQuery={setQuery} log={g} />;
}
