import type { Character } from './pobImport';
import { statValue } from './pobImport';
import { getClassArt } from './classArt';

// The dashboard hero card for an imported character. The portrait is the class's gold figure (CLASS-ART), or the class's first letter when it has no figure.
export default function HeroCard({ character, onNavigate }: { character: Character; onNavigate: (id: string) => void }) {
  const sub = [`Lv. ${character.level}`, character.ascendancy].filter(Boolean).join('  |  ');
  const art = getClassArt(character.className);
  return (
    <section className="card hero hero-live">
      <div className={art ? 'portrait has-art' : 'portrait'} aria-hidden="true">
        {art ? <img src={art} alt="" draggable={false} /> : character.className.slice(0, 1).toUpperCase()}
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
