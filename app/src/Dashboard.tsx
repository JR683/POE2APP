import type { ReactNode } from 'react';
import HeroCard from './HeroCard';
import LastItem from './LastItem';
import StaleHint, { StaleChip } from './StaleHint';
import { statValue } from './pobImport';
import type { Character } from './pobImport';
import BuildBanner from './BuildBanner';
import { DefenceCard } from './DefenceView';
import YourBuildsCard from './YourBuildsCard';
import { loadPlan } from './planStore';
import type { Plan } from './buildFileLib';

function Card({ title, className = '', children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={`card ${className}`}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}

const STATS = ['Damage (DPS)', 'Life', 'Energy Shield', 'Mana', 'Armour', 'Evasion', 'Resistances'];

function Soon({ text }: { text: string }) {
  return <p className="soon">{text}</p>;
}

// Dashboard in the layout of Jerry's mockup. Cards that are not built yet are placeholders.
export default function Dashboard({ onNavigate, character = null, plan: given }: { onNavigate: (id: string) => void; character?: Character | null; plan?: Plan | null }) {
  const plan = given === undefined ? loadPlan() : given;
  return (
    <div className="dash">
      <BuildBanner character={character} />
      <StaleHint />
      <div className="dash-hero">
        {character ? <HeroCard character={character} onNavigate={onNavigate} /> : (
        <section className="card hero">
          <div className="portrait" aria-hidden="true">
            ?
          </div>
          <div className="hero-info">
            <h2>Import your character</h2>
            <p className="hero-sub muted">Class, level, ascendancy</p>
            <div className="resources">
              {[['Life', 'life'], ['Mana', 'mana'], ['Spirit', 'spirit']].map(([k, c]) => (
                <span key={k} className={`res res-${c}`}>
                  <span className="res-label">{k}</span>
                  <span className="res-value">--</span>
                </span>
              ))}
            </div>
            <p className="soon">Paste a Path of Building 2 code to fill in your class, level and stats.</p>
            <p>
              <button className="btn" onClick={() => onNavigate('character')}>
                Import your character
              </button>
            </p>
          </div>
        </section>
        )}
        <Card title="Build Health" className="health">
          <div className="ring" aria-hidden="true">
            --
          </div>
          <ul className="ratings">
            {['Damage', 'Survivability', 'Clear Speed', 'Bossing'].map((r) => (
              <li key={r}>
                <span>{r}</span>
                <span className="muted">--</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Next Upgrade">
          <Soon text="Upgrade suggestions arrive with the advisor (milestone M3)." />
        </Card>
      </div>

      <DefenceCard character={character} onNavigate={onNavigate} />
      <div className="dash-grid">
        <div className="dash-col">
          <Card title="Character Overview" className="tall">
            <div className="split">
              <div className="art-placeholder" aria-hidden="true" />
              <ul className="ratings stats">
                {STATS.map((k) => character ? (
                  <li key={k}>
                    <span className="muted">{k}</span>
                    <span>{statValue(character, k)}</span>
                  </li>
                ) : (
                  <li key={k}>
                    <span className="muted">{k}</span>
                    <span className="muted">--</span>
                  </li>
                ))}
              </ul>
            </div>
            <Soon text="Stats come from your imported or planned build, never from reading the game." />
          </Card>
          <Card title="Your Builds">
            <YourBuildsCard plan={plan} onNavigate={onNavigate} />
          </Card>
        </div>

        <div className="dash-col">
          <Card title="Latest Item Analysis">
            <div className="split">
              <div className="art-placeholder item-art" aria-hidden="true" />
              <LastItem onNavigate={onNavigate} />
            </div>
          </Card>
          <Card title="Build Discovery">
            <Soon text="Suggests a build that uses your items. Later." />
          </Card>
          <Card title="Progression Advisor">
            <Soon text="A checklist of what to improve next. Arrives in milestone M3." />
          </Card>
        </div>

        <div className="dash-col">
          <Card title="Market Intelligence">
            <div className="ranges" aria-label="Chart range">
              {['1D', '1W', '1M', '3M', '6M'].map((r) => (
                <span key={r} className="range">
                  {r}
                </span>
              ))}
            </div>
            <StaleChip />
            <Soon text="Charts use the price history that poe.ninja provides (P12)." />
            <p>
              <button className="btn" onClick={() => onNavigate('market')}>
                Open Market Intel
              </button>
            </p>
          </Card>
          <Card title="Passive Tree Optimizer">
            <Soon text="Suggests passives to take or swap. Arrives with the advisor (milestone M3)." />
          </Card>
          <Card title="Support Gem Analysis">
            <Soon text="Later." />
          </Card>
        </div>
      </div>
    </div>
  );
}
