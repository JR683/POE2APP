import type { Character } from './pobImport';
import { statValue } from './pobImport';

// The dashboard hero card for an imported character. The portrait is a placeholder until our own class art exists.
export default function HeroCard({ character, onNavigate }: { character: Character; onNavigate: (id: string) => void }) {
  const sub = [`Lv. ${character.level}`, character.ascendancy].filter(Boolean).join('  |  ');
  return (
    <section className="card hero hero-live">
      <div className="portrait" aria-hidden="true">
        {character.className.slice(0, 1).toUpperCase()}
      </div>
      <div className="hero-info">
        <h2>{character.className}</h2>
        <p className="hero-sub muted">{sub}</p>
        <div className="resources">
          {[['Life', 'life'], ['Mana', 'mana'], ['Spirit', 'spirit']].map(([k, c]) => (
            <span key={k} className={`res res-${c}`}>
              <span className="res-label">{k}</span>
              <span className="res-value">{statValue(character, k)}</span>
            </span>
          ))}
        </div>
        {character.mainSkill ? <p className="hero-skill">Main skill: {character.mainSkill}</p> : null}
        <p className="soon">
          Imported from a Path of Building 2 code{character.importedAt ? ` on ${character.importedAt.slice(0, 10)}` : ''}.{' '}
          <button className="btn btn-quiet" onClick={() => onNavigate('character')}>
            Replace character
          </button>
        </p>
      </div>
    </section>
  );
}
