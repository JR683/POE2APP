// SK2: the Skill & Supports tab. The gem browser (Find a gem, Skills or Supports, Pick a gem, supports that fit) moved here from the Build Planner.
// Save to Build Planner still writes to the plan kept in this browser, as it did on the Build Planner page.
import { useState } from 'react';
import type { Character } from './pobImport';
import GemBrowser from './GemBrowser';
import { usePlanGame } from './PlanSkills';
import { PlanLink } from './planGems';
import type { Plan } from './buildFileLib';
import { loadPlan, savePlan } from './planStore';
import ManualSkillPicker from './ManualSkillPicker';

export default function SkillsPage({ character }: { character: Character | null }) {
  const game = usePlanGame();
  const [, setSaved] = useState(0);
  const link = { load: () => loadPlan(), save: (p: Plan) => { const ok = savePlan(p); setSaved((n) => n + 1); return ok; } };
  return (
    <>
      <section className="card def-card sk-mine">
        <h3>My skills &amp; supports</h3>
        <p className="def-hint">Pick skill gems Path of Building does not know yet, with their supports. Offence and Recommendations use them too.</p>
        <ManualSkillPicker character={character ? { className: character.className, ascendancy: character.ascendancy, level: character.level } : null} set={game?.gems ?? null} />
      </section>
      <div className="def plan gm-plan"><PlanLink.Provider value={link}><GemBrowser gems={game?.gems ?? null} /></PlanLink.Provider></div>
    </>
  );
}
