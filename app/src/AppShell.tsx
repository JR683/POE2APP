import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import CharacterView from './CharacterView';
import Dashboard from './Dashboard';
import ItemView from './ItemView';
import MarketView from './MarketView';
import Sidebar from './Sidebar';
import UpdateNotice from './UpdateNotice';
import GameDataNotice from './GameDataNotice';
import WhatsNew from './WhatsNew';
import DataSettings from './DataSettings';
import ArtBackground from './ArtBackground';
import BackgroundSettings from './BackgroundSettings';
import { ART_CREDIT } from './backgroundLib';
import { ICON_CREDIT } from './iconsLib';
import { TREE_ART_CREDIT } from './treeArtLib';
import { useBackground } from './useBackground';
import { DEFAULT_NAV, NAV } from './navItems';
import { clearCharacter, loadCharacter, saveCharacter } from './pobImport';
import { loadManual, mergeManualSkills, onManualChange } from './manualSkills';
import type { Character } from './pobImport';
import { APP_VERSION, GGG_NOTICE } from './version';

const TreeView = lazy(() => import('./tree/TreeView'));
const BuildPlanner = lazy(() => import('./BuildPlanner'));
const LootTracker = lazy(() => import('./LootTracker'));
const GameLog = lazy(() => import('./GameLog'));
const SkillsPage = lazy(() => import('./SkillsPage'));

export default function App() {
  const [active, setActive] = useState<string>(DEFAULT_NAV);
  const current = NAV.find((n) => n.id === active) ?? NAV[0];
  const [imported, setCharacter] = useState<Character | null>(() => loadCharacter());
  // SK1b: in-app skill picks, merged for every tab.
  const [picks, setPicks] = useState(0);
  useEffect(() => onManualChange(() => setPicks((n) => n + 1)), []);
  const character = useMemo(() => (imported ? mergeManualSkills(imported, loadManual(imported)) : null), [imported, picks]);
  const bg = useBackground(active);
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
      <ArtBackground art={bg.shown} on={bg.settings.on} upcoming={bg.upcoming} />
      <Sidebar active={active} onSelect={setActive} />
      <div className="content">
        <UpdateNotice />
        <GameDataNotice />
        <main>
          {active === 'dashboard' ? (
            <Dashboard onNavigate={setActive} character={character} />
          ) : active === 'item' ? (
            <ItemView character={character} />
          ) : active === 'character' ? (
            <CharacterView character={character} onImport={importCharacter} onClear={forgetCharacter} onOpenSkills={() => setActive('skills')} />
          ) : active === 'tree' ? (
            <Suspense fallback={<section className="card"><p className="soon">Loading the passive tree{'\u2026'}</p></section>}>
              <TreeView character={character} />
            </Suspense>
          ) : active === 'builds' ? (
            <Suspense fallback={<section className="card"><p className="soon">Loading the Build Planner{'\u2026'}</p></section>}>
              <BuildPlanner character={character} />
            </Suspense>
          ) : active === 'loot' ? (
            <Suspense fallback={<section className="card"><p className="soon">Loading the Loot Tracker...</p></section>}>
              <LootTracker />
            </Suspense>
          ) : active === 'glog' ? (
            <Suspense fallback={<section className="card"><p className="soon">Loading the Game Log...</p></section>}>
              <GameLog />
            </Suspense>
          ) : active === 'market' ? (
            <MarketView />
          ) : active === 'settings' ? (
            <>
              <BackgroundSettings bg={bg} />
              <DataSettings />
              <WhatsNew />
            </>
          ) : active === 'skills' ? (
            <Suspense fallback={<section className="card"><p className="soon">Loading Skill &amp; Supports...</p></section>}>
              <SkillsPage character={character} />
            </Suspense>
          ) : active === 'recs' ? (
            <Recommendations character={character} />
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
          <span>{ICON_CREDIT}</span>
          {bg.settings.on ? <span>{ART_CREDIT}</span> : null}
          {active === 'tree' ? <span>{TREE_ART_CREDIT}</span> : null}
        </footer>
      </div>
    </div>
  );
}

import Recommendations from './RecommendationsPage';
