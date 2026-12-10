// P09c: the inside of the Dashboard's "Your Builds" card: the saved plan, or how to make one.
import type { Plan } from './buildFileLib';
import { planCounts } from './planStore';

export default function YourBuildsCard({ plan, onNavigate }: { plan: Plan | null; onNavigate: (id: string) => void }) {
  const c = plan ? planCounts(plan) : null;
  return (
    <>
      {plan && c ? (
        <>
          <p className="your-build"><b>{plan.name}</b></p>
          <p className="soon">{c.points + c.ascendancy} passives, {c.skills} skills, {c.notes} notes{plan.patch ? `, tree patch ${plan.patch}` : ''}.</p>
        </>
      ) : <p className="soon">Your saved builds appear here.</p>}
      <p><button className="btn" onClick={() => onNavigate('builds')}>{plan ? 'Open in Build Planner' : 'Open Build Planner'}</button></p>
    </>
  );
}
