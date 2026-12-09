import { useState } from 'react';
import CharacterView from './CharacterView';
import Dashboard from './Dashboard';
import ItemView from './ItemView';
import MarketView from './MarketView';
import Sidebar from './Sidebar';
import UpdateNotice from './UpdateNotice';
import GameDataNotice from './GameDataNotice';
import WhatsNew from './WhatsNew';
import DataSettings from './DataSettings';
import { DEFAULT_NAV, NAV } from './navItems';
import { clearCharacter, loadCharacter, saveCharacter } from './pobImport';
import type { Character } from './pobImport';
import { APP_VERSION, GGG_NOTICE } from './version';

export default function App() {
  const [active, setActive] = useState<string>(DEFAULT_NAV);
  const current = NAV.find((n) => n.id === active) ?? NAV[0];
  const [character, setCharacter] = useState<Character | null>(() => loadCharacter());
  const importCharacter = (c: Character) => {
    saveCharacter(c);
    setCharacter(c);
  };
  const forgetCharacter = () => {
    clearCharacter();
    setCharacter(null);
  };

  return (
    <div className="shell">
      <Sidebar active={active} onSelect={setActive} />
      <div className="content">
        <UpdateNotice />
        <GameDataNotice />
        <main>
          {active === 'dashboard' ? (
            <Dashboard onNavigate={setActive} character={character} />
          ) : active === 'item' ? (
            <ItemView />
          ) : active === 'character' ? (
            <CharacterView character={character} onImport={importCharacter} onClear={forgetCharacter} />
          ) : active === 'market' ? (
            <MarketView />
          ) : active === 'settings' ? (
            <>
              <DataSettings />
              <WhatsNew />
            </>
          ) : (
            <section className="card">
              <h2>{current.label}</h2>
              <p className="soon">{current.note}</p>
            </section>
          )}
        </main>
        <footer>
          <span>Version {APP_VERSION}</span>
          <span>{GGG_NOTICE}</span>
        </footer>
      </div>
    </div>
  );
}
