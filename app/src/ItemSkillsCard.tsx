// P10d: the "Skills from items" card on the Offence tab (rows from offence/itemSkillsView.ts).
import type { ItemSkillRow } from './offence/itemSkillsView';

export default function ItemSkillsCard({ rows }: { rows: ItemSkillRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="card def-card">
      <h3>Skills from items <span className="cf cf-derived" title="Read from Path of Building 2's skill files">PoB2 skill files</span></h3>
      <div className="table-wrap">
        <table className="def-t iv-skills">
          <thead><tr><th>Skill</th><th className="r">Level</th><th>From</th><th>What it does</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}><td><b>{r.name}</b></td><td className="r">{r.level}</td><td>{r.from}</td><td><span className={`cf cf-${r.tone}`}>{r.chip}</span><small className="iv-under">{r.text}</small></td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="def-hint">The numbers are read from Path of Building 2's skill data each time the game data updates, so they follow the patch. They are the skill's own base numbers, before your passives, supports and gear.</p>
    </section>
  );
}
