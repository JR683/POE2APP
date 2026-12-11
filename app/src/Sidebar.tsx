import { NAV } from './navItems';

interface Props {
  active: string;
  onSelect: (id: string) => void;
}

export default function Sidebar({ active, onSelect }: Props) {
  return (
    <aside className="sidebar">
      <div className="wordmark">
        <span className="wordmark-poe">POE2</span>
        <span className="wordmark-app">APP</span>
      </div>
      <nav aria-label="Sections">
        {NAV.map((item) => (
          <button
            key={item.id}
            className={item.id === active ? 'nav-item active' : 'nav-item'}
            aria-current={item.id === active ? 'page' : undefined}
            onClick={() => onSelect(item.id)}
          >
            <span className="nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            {item.label}
          </button>
        ))}
      </nav>
      <div className="rail-art" aria-hidden="true">
        <img src="./art/rail-figure.png" alt="" draggable={false} />
      </div>
    </aside>
  );
}
