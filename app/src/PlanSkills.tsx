// BPICONS1a: Build Planner skill rows in look C: gem ring, linked support pictures, and a Stats button (offence/planSkillsView.ts).
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import type { PlanSkill } from './buildFileLib';
import { pickPack, useDefencePacks } from './DefenceView';
import { loadDefence } from './defenceUi';
import { loadGameIndex } from './gameDataLib';
import { gemKey, skillFor } from './iconsLib';
import type { IconIndex } from './iconsLib';
import { loadBases } from './offence/bases';
import { loadGemSet } from './offence/gemLoader';
import { MARK_TEXT } from './offence/planSkillsView';
import type { PlanGame, PlanSkillView } from './offence/planSkillsView';
import { loadSkills } from './offence/skillMaths';
import { loadTree } from './offence/modPool';
import { loadModTable } from './modLinesLib';

let gameOnce: Promise<Omit<PlanGame, 'pack'>> | null = null;
// Our own saved game data and rule packs, once per page load.
export function usePlanGame(): PlanGame | null {
  const set = useDefencePacks();
  const [g, setG] = useState<Omit<PlanGame, 'pack'> | null>(null);
  useEffect(() => {
    let alive = true;
    gameOnce ??= Promise.all([loadBases(), loadGameIndex(), loadSkills(), loadGemSet(), loadTree(), loadModTable()]).then(([bases, index, skills, gems, tree, mods]) => ({ bases, index, skills, gems, tree, mods }));
    gameOnce.then((d) => { if (alive) setG(d); });
    return () => { alive = false; };
  }, []);
  return g ? { ...g, pack: set ? pickPack(set, loadDefence().packId)?.pack ?? null : null } : null;
}

// A gem picture, else a letter in the gem colour.
function GemPic({ name, index, support = false }: { name: string; index: IconIndex | null; support?: boolean }) {
  const [broken, setBroken] = useState(false);
  const pick = skillFor(broken ? null : index, name, support);
  if (pick.kind === 'letter') return <i className={`bp-letter gem-${pick.color}`} aria-hidden="true">{pick.letter}</i>;
  return <img src={pick.src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />;
}
function ringOf(index: IconIndex | null, name: string): string {
  const k = gemKey(name);
  return index?.colors && Object.prototype.hasOwnProperty.call(index.colors, k) ? index.colors[k] : 'w';
}

function Detail({ v }: { v: PlanSkillView }) {
  return (
    <div className="bp-detail">
      {v.stats ? <div className="bp-stats">{v.stats.rows.map((r) => <div className="bp-st" key={r.label}><span>{r.label}</span><b>{r.value}{r.sub ? <small> ({r.sub})</small> : null}</b></div>)}</div> : null}
      <p className="bp-basis">{v.stats ? v.stats.basis : v.why}</p>
      {v.supports.length ? <b className="bp-h">Supports</b> : null}
      <ul className="bp-sups">
        {v.supports.map((x) => <li key={x.name}><b>{x.name}</b><span className="bp-fx">{x.text}</span><i className={`bp-mk bp-mk-${x.mark}`}>{MARK_TEXT[x.mark]}</i></li>)}
      </ul>
    </div>
  );
}

export function SkillRow({ s, v, index, note, open = false }: { s: PlanSkill; v: PlanSkillView | null; index: IconIndex | null; note: ReactNode; open?: boolean }) {
  const [shown, setShown] = useState(open);
  return (
    <div className="bp-row">
      <span className={`bp-gem gem-ring-${ringOf(index, s.name)}`}><GemPic name={s.name} index={index} /></span>
      <div className="bp-main">
        <div className="bp-top">
          <b>{s.name}</b>
          {v ? (
            <span>
              <span className={v.stats ? 'bp-mini' : 'bp-mini bp-na'}>{v.stats ? v.stats.summary : v.why}</span>
              <button type="button" className="bp-tog" aria-expanded={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide stats' : 'Stats'}</button>
            </span>
          ) : null}
        </div>
        {s.supports.length ? <div className="bp-chain">{s.supports.map((x) => <span className="bp-s" key={x.id} title={x.name}><GemPic name={x.name} index={index} support /></span>)}</div> : null}
        <small className="plan-sup">{s.supports.map((x) => x.name).join(', ') || 'no supports'}</small>
        {v?.group ? <small className="plan-sup">{v.group}</small> : null}
        {shown && v ? <Detail v={v} /> : null}
        {note}
      </div>
    </div>
  );
}
