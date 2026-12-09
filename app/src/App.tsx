import { useState } from 'react';
import MarketView from './MarketView';
import UpdateNotice from './UpdateNotice';
import GameDataNotice from './GameDataNotice';
import WhatsNew from './WhatsNew';
import { APP_VERSION, GGG_NOTICE } from './version';

const TABS = [
  { id: 'prices', label: 'Prices', note: 'Prices saved from poe.ninja and refreshed about once an hour.' },
  { id: 'item', label: 'Item check', note: 'Paste an item to see what it is worth. Arrives in milestone M1.' },
  { id: 'builds', label: 'Builds', note: 'Build planner and .build export arrive in milestone M2.' },
  { id: 'tree', label: 'Tree', note: 'The passive skill tree viewer arrives in milestone M2.' },
  { id: 'whatsnew', label: "What's new", note: '' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function App() {
  const [active, setActive] = useState<TabId>('prices');
  const current = TABS.find((t) => t.id === active)!;

  return (
    <div className="app">
      <UpdateNotice />
      <GameDataNotice />
      <header>
        <h1>POE2APP</h1>
        <p className="tagline">Path of Exile 2 companion</p>
      </header>
      <nav role="tablist" aria-label="Sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={tab.id === active}
            className={tab.id === active ? 'tab active' : 'tab'}
            onClick={() => setActive(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <main role="tabpanel">
        {active === 'whatsnew' ? (
          <WhatsNew />
        ) : (
          <section>
            <h2>{current.label}</h2>
            <p>{current.note}</p>
            {active === 'prices' ? <MarketView /> : null}
          </section>
        )}
      </main>
      <footer>
        <span>Version {APP_VERSION}</span>
        <span>{GGG_NOTICE}</span>
      </footer>
    </div>
  );
}
