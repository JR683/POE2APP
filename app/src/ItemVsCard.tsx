// P10h: the Versus your build card under the Item Analyzer result, for a pasted weapon (mockup shots/P10-item-weapon-desktop.png).
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { pickPack } from './DefenceView';
import type { PackSet } from './defence/packLoader';
import type { ItemBase } from './gameDataLib';
import type { ParsedItem } from './itemParser';
import DefenceVsCard, { RememberVs } from './DefenceVsCard';
import { mainUsesWeapon } from './itemVsBuild';
import { weaponView } from './vsWeapons';
import { loadSkills } from './offence/skillMaths';
import type { SkillData } from './skillDataLib';
import { VERDICT_CLASS, isWeaponItem, sumText, weaponRows, weaponTiles } from './itemVsView';
import type { Character } from './pobImport';

interface Props { item: ParsedItem; bases: ItemBase[]; character: Character | null; set: PackSet | null; packId?: string | null }

const HINT = 'Not counted, in both numbers: your passive tree, other gear, skill supports and the enemy. Bonded runes need the matching second item. The skill is not part of this number.';

// P11: our own site's skill data, loaded once, tells whether the main skill is a weapon attack.
let skillsOnce: Promise<SkillData | null> | null = null;
function useSkillData(on: boolean): SkillData | null {
  const [data, setData] = useState<SkillData | null>(null);
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    skillsOnce ??= loadSkills();
    void skillsOnce.then((d) => { if (live) setData(d); });
    return () => { live = false; };
  }, [on]);
  return data;
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="def plan iv">
      <section className="card def-card">
        <h3>Versus your build <span className="cf cf-unverified">Worked out here</span></h3>
        {children}
      </section>
    </div>
  );
}

export default function ItemVsCard({ item, bases, character, set, packId = null }: Props) {
  const skills = useSkillData(!!character);
  const [picked, setPicked] = useState<{ item: ParsedItem; set: number | null; hand: number | null } | null>(null);
  if (!isWeaponItem(item, bases)) return <DefenceVsCard item={item} bases={bases} character={character} set={set} packId={packId} />;
  if (!character) return <Shell><p className="muted">Import your character on the Stats &amp; import tab to compare this weapon with yours.</p></Shell>;
  if (!set) return <Shell><p className="muted">Loading the rule packs...</p></Shell>;
  const input = { offence: character.offence, item, bases, pack: pickPack(set, packId)?.pack ?? null, weaponSkill: mainUsesWeapon(character.offence, skills), skillData: skills };
  const mine = picked && picked.item === item ? picked : null;
  const view = weaponView(input, character.gear, mine ? mine.set : null, mine ? mine.hand : null);
  const first = mine ? weaponView(input, character.gear, null, null).verdict : view.verdict;
  const c = view.c;
  const dual = view.dual;
  const v = view.verdict;
  const chip = <span className={`verdict ${VERDICT_CLASS[v.tone]}`}>{v.headline}</span>;
  const w = view.worn;
  const sets = view.sets.length > 1 ? (
    <>
      <p className="def-sub">Compare with the weapon in:</p>
      <p className="iv-pick">
        {view.sets.map((s, i) => (
          <button key={s.set} type="button" className={i === view.pick ? 'chipbtn on' : 'chipbtn'} aria-pressed={i === view.pick} onClick={() => setPicked({ item, set: i, hand: null })}>
            {`Weapon set ${s.set}: ${s.main.name}${s.mainSkill ? ' (your main skill)' : ''}`}
          </button>
        ))}
      </p>
    </>
  ) : null;
  const hands = dual && view.set && view.set.off ? (
    <>
      <p className="def-sub">{`You hold two weapons in weapon set ${view.set.set}. Pick the hand this weapon would go in.`}</p>
      <p className="iv-pick">
        {[view.set.main, view.set.off].map((x, i) => (
          <button key={i} type="button" className={i === dual.pick ? 'chipbtn on' : 'chipbtn'} aria-pressed={i === dual.pick} onClick={() => setPicked({ item, set: view.pick, hand: i })}>
            {`${i === 0 ? 'Main' : 'Off'} hand: ${x.name}${i === dual.best ? ' (best)' : ''}`}
          </button>
        ))}
      </p>
    </>
  ) : null;
  if (c.kind !== 'ok' || !w) return <Shell>{sets}<p className="iv-verdict">{chip} {v.text}</p></Shell>;
  const rows = weaponRows(c);
  const sums = sumText(c);
  return (
    <Shell>
      {sets}
      {hands}
      <p className="def-sub">
        If this weapon replaces your weapon in weapon set {view.set ? view.set.set : character.offence?.weaponSet ?? 1}: <b>{w.name}</b> ({w.base}, quality {w.quality}%).
      </p>
      <p className="iv-verdict">{chip} {v.text}</p>
      <RememberVs item={item} verdict={first} />
      <div className="tiles iv-tiles">
        {(dual ? dual.tiles : weaponTiles(c)).map((t) => (
          <div className="tile" key={t.label}>
            <div className="k">{t.label}</div>
            <div className="big">{t.value}</div>
            <small>was {t.was} {t.delta ? <small className={t.up ? 'iv-up' : 'iv-down'}>{t.delta}</small> : null}</small>
          </div>
        ))}
      </div>
      <h4 className="item-group">What you lose and gain</h4>
      {rows.length ? (
        <ul className="iv-lines">
          {rows.map((r, i) => (
            <li key={i}>
              <span className={`chip ${r.state === 'lose' ? 'iv-bad' : r.state === 'gain' ? 'iv-good' : ''}`}>{r.state === 'lose' ? 'Lose' : r.state === 'gain' ? 'Gain' : 'Changes'}</span> {r.text}
              {r.note ? <small className="muted"> {r.note}</small> : null}
            </li>
          ))}
        </ul>
      ) : <p className="muted">Nothing else changes.</p>}
      {sums ? <p className="def-sub">Added up: {sums}.</p> : null}
      {c.handNote ? <p className="def-sub">{c.handNote}</p> : null}
      <details className="maths">
        <summary>Show the maths</summary>
        <div className="maths-body"><pre className="plan-json">{[...(dual ? dual.maths : []), ...c.maths, "Same rules as the Offence tab's weapon card, so the two numbers can be compared."].join('\n')}</pre></div>
      </details>
      <p className="def-hint">{HINT}</p>
      {view.sets.length > 1 ? <p className="def-hint">The set your main skill uses is picked first and marked. Picking the other set swaps the whole card to that weapon and its skills; the choice is kept per paste only.</p> : null}
    </Shell>
  );
}
