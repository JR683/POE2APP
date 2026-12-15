// The Defence tab (option A) and the Dashboard "Defence check" card. Numbers come from buildDefenceView in defence/view.ts.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { defaultPack, loadPacks } from './defence/packLoader';
import type { LoadedPack, PackSet } from './defence/packLoader';
import { DAMAGE_TYPES } from './defence/types';
import { buildDefenceView, defaultInput } from './defence/view';
import type { CharacterLike, ViewInput } from './defence/view';
import { RecoveryCard } from './DefenceRecovery';
import { AilmentCard, ArmourCard, AvoidCard, Badge, Derived, Legend, MaxHitCard, MaxHitTiles, NotCalculatedCard, PoolsCard, ResistCard, TraceCard } from './DefenceParts';
import { TYPE_LABEL, levelOptions, loadDefence, num, parseAccuracy, saveDefence, sliderMax } from './defenceUi';
import type { DefenceSettings } from './defenceUi';
import { DefenceRankCard } from './DefenceRank';
import { ClassStartCard } from './ClassStartCard';
import { StunAilmentCard } from './StunAilmentCard';
import type { StunCardCharacter } from './StunAilmentCard';
import { loadTree } from './offence/modPool';
import type { TreeData } from './treeDataLib';

let packsOnce: Promise<PackSet> | null = null;
// Loads the rule packs once per page load (fetch, never cached by the service worker).
export function useDefencePacks(): PackSet | null {
  const [set, setSet] = useState<PackSet | null>(null);
  useEffect(() => {
    let alive = true;
    packsOnce ??= loadPacks().catch((e: unknown) => ({ packs: [], errors: [e instanceof Error ? e.message : 'The rule packs did not load.'] }));
    packsOnce.then((s) => alive && setSet(s));
    return () => {
      alive = false;
    };
  }, []);
  return set;
}

export const pickPack = (set: PackSet, id: string | null): LoadedPack | null => set.packs.find((p) => p.id === id) ?? defaultPack(set);
export function inputFor(character: CharacterLike, lp: LoadedPack, s: DefenceSettings): ViewInput {
  const base = defaultInput(character, lp.pack);
  return { type: s.type, size: s.size ?? base.size, level: s.level ?? base.level, accuracy: s.accuracy };
}

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="def">
      <section className="card def-card">
        <h3>{title}</h3>
        {children}
      </section>
    </div>
  );
}

interface BodyProps { character: CharacterLike | null; set: PackSet | null; settings: DefenceSettings; onChange: (patch: Partial<DefenceSettings>) => void; tree?: TreeData | null }
// Everything the tab shows, from props only, so tests can render it without fetch.
export function DefenceBody({ character, set, settings, onChange, tree = null }: BodyProps) {
  if (!character) return <Shell title="Defence"><p className="muted">Import your character on the Stats &amp; import tab first.</p></Shell>;
  if (!set) return <Shell title="Defence"><p className="muted">Loading the rule packs…</p></Shell>;
  const lp = pickPack(set, settings.packId);
  if (!lp) return <Shell title="Defence"><p className="muted">The rule packs did not load: {set.errors.join('; ') || 'no packs found'}.</p></Shell>;
  const input = inputFor(character, lp, settings);
  const r = buildDefenceView(character, lp.pack, input, tree); // H6: with the passive tree lines
  if (!r.ok) return <Shell title="Defence"><p className="muted">{r.reason}</p></Shell>;
  const v = r.view;
  const acc = v.accuracy;
  const levels = levelOptions(acc.minLevel, acc.maxLevel);
  return (
    <div className="def">
      <div className="def-top">
        <div>
          <h2>Defence</h2>
          <p className="def-sub">What one hit does to you, layer by layer. Rules: {lp.label}, patch {v.patch}. Overall <Badge c={v.confidence} /></p>
        </div>
      </div>
      <section className="card def-card">
        <div className="def-ctrl">
          <div className="def-field">
            Rules
            <div className="seg small" role="group" aria-label="Rules pack">
              {set.packs.map((p) => <button key={p.id} type="button" className={p.id === lp.id ? 'seg-btn on' : 'seg-btn'} aria-pressed={p.id === lp.id} onClick={() => onChange({ packId: p.id })}>{p.label}</button>)}
            </div>
          </div>
          <div className="def-field">
            Hit type
            <div className="seg small" role="group" aria-label="Hit type">
              {DAMAGE_TYPES.map((t) => <button key={t} type="button" className={t === input.type ? 'seg-btn on' : 'seg-btn'} aria-pressed={t === input.type} onClick={() => onChange({ type: t })}>{TYPE_LABEL[t]}</button>)}
            </div>
          </div>
          <label className="def-field">
            Hit size <span className="def-size">{num(input.size)}</span>
            <input type="range" min={50} max={Math.max(sliderMax(v.pools.total), input.size)} step={25} value={input.size} onChange={(e) => onChange({ size: Number(e.target.value) })} />
          </label>
          {levels.length ? (
            <label className="def-field">
              Monster level
              <select value={acc.level ?? ''} onChange={(e) => onChange({ level: Number(e.target.value) })}>
                {levels.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <span className="def-hint">Accuracy {num(acc.fromLevel)} at level {num(acc.level)} <Derived text={acc.badge ?? 'Derived from Path of Building'} /></span>
            </label>
          ) : null}
          <label className="def-field">
            Monster accuracy
            <span className="def-row">
              <input type="number" min={0} max={1000000} placeholder={acc.fromLevel !== null ? String(acc.fromLevel) : 'none'} value={settings.accuracy ?? ''} onChange={(e) => onChange({ accuracy: parseAccuracy(e.target.value) })} />
              {settings.accuracy !== null ? <button type="button" className="btn" onClick={() => onChange({ accuracy: null })}>Use level</button> : null}
            </span>
            <span className="def-hint">{acc.source === 'typed' ? `Typed ${num(acc.used)} overrides the monster level.` : 'Type a number to override the monster level.'}</span>
          </label>
        </div>
      </section>
      <Legend />
      <DefenceRankCard v={v} character={character as StunCardCharacter} pack={lp.pack} tree={tree} />
      <div className="def-grid def-a1"><MaxHitCard v={v} /><PoolsCard v={v} /></div>
      <div className="def-grid def-3"><ArmourCard v={v} /><ResistCard v={v} /><AvoidCard v={v} /></div>
      <StunAilmentCard character={character as StunCardCharacter} pack={lp.pack} tree={tree} />
      <div className="def-grid def-a1"><AilmentCard v={v} /><div className="def-col"><RecoveryCard v={v} /><NotCalculatedCard v={v} /></div></div>
      <ClassStartCard className={(character as { className?: string }).className} level={character.level} />
      <TraceCard v={v} />
    </div>
  );
}

export default function DefenceView({ character }: { character: CharacterLike | null }) {
  const set = useDefencePacks();
  const [settings, setSettings] = useState<DefenceSettings>(() => ({ ...loadDefence(), tab: 'defence' }));
  const onChange = (patch: Partial<DefenceSettings>) => {
    const n = { ...settings, ...patch };
    saveDefence(n);
    setSettings(n);
  };
  const [tree, setTree] = useState<TreeData | null>(null);
  useEffect(() => {
    let live = true;
    loadTree().then((t) => { if (live) setTree(t); }).catch(() => undefined);
    return () => { live = false; };
  }, []);
  return <DefenceBody character={character} set={set} settings={settings} onChange={onChange} tree={tree} />;
}

// Dashboard card: the five max-hit tiles and a button to the Defence tab.
export function DefenceCardBody({ character, set, onOpen }: { character: CharacterLike | null; set: PackSet | null; onOpen: () => void }) {
  const lp = set ? pickPack(set, loadDefence().packId) : null;
  const r = character && lp ? buildDefenceView(character, lp.pack, defaultInput(character, lp.pack)) : null;
  return (
    <section className="card dash-def def">
      <h3>Defence check {r && r.ok ? <Badge c={r.view.confidence} /> : null}</h3>
      {!character ? <p className="muted">Import your character to see the biggest hit of each type you survive.</p> : null}
      {character && !set ? <p className="muted">Loading the rule packs…</p> : null}
      {character && set && !lp ? <p className="muted">The rule packs did not load.</p> : null}
      {r && !r.ok ? <p className="muted">{r.reason}</p> : null}
      {r && r.ok ? <MaxHitTiles v={r.view} /> : null}
      <div className="def-row">
        {r && r.ok ? <span className="muted">Biggest single hit you survive, all avoidance failed. Rules: {lp?.label}.</span> : null}
        <button type="button" className="btn" onClick={onOpen}>{character ? 'Open Defence' : 'Import your character'}</button>
      </div>
    </section>
  );
}

export function DefenceCard({ character, onNavigate }: { character: CharacterLike | null; onNavigate: (id: string) => void }) {
  const set = useDefencePacks();
  const open = () => {
    if (character) saveDefence({ ...loadDefence(), tab: 'defence' });
    onNavigate('character');
  };
  return <DefenceCardBody character={character} set={set} onOpen={open} />;
}
