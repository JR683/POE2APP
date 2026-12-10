import { useEffect, useState } from 'react';
import PriceStatus from './PriceStatus';
import { GROUPS, autoUnit, changeLabel, filterSort, formatAmount, formatCount, groupFor, loadPriceFile, lowSupport, priceIn, sparkPath, unitLabel, unitsOf } from './marketLib';
import type { SortKey, Unit } from './marketLib';
import { priceFetch } from './priceSource';
import ItemIcon, { useIconIndex } from './ItemIcon';
import type { IconIndex } from './iconsLib';
import SyncBar, { usePricesVersion } from './PriceSync';
import { loadPriceIndex } from './pricesLib';
import type { PriceFile, PriceIndex, PriceLine } from './pricesLib';

const PAGE = 100;
const CURRENCY_FILE = 'exchange-Currency.json';

interface TableProps {
  lines: PriceLine[];
  kind: string;
  units: Unit[];
  unitId: string;
  names: PriceLine[];
  icons?: IconIndex | null;
}

export function MarketTable({ lines, kind, units, unitId, names, icons = null }: TableProps) {
  return (
    <div className="table-wrap">
      <table className="market-table">
        <thead>
          <tr>
            <th>Name</th>
            <th className="num">Price</th>
            <th>Trend</th>
            <th className="num">{kind === 'item' ? 'Listings' : 'Volume'}</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => {
            const unit = unitId === 'auto' ? autoUnit(l.value, units) : units.find((u) => u.id === unitId) ?? null;
            const path = sparkPath(l.spark);
            const change = changeLabel(l.change);
            return (
              <tr key={`${l.id}-${l.variant}`}>
                <td>
                  <span className="mk-name"><ItemIcon name={l.name} index={icons} /><span>{l.name}
                  {l.baseType || l.variant ? <small>{[l.baseType, l.variant].filter(Boolean).join(', ')}</small> : null}</span></span>
                </td>
                <td className="num">{unit ? `${formatAmount(priceIn(l.value, unit))} ${unitLabel(unit.id, names)}` : formatAmount(l.value)}</td>
                <td>
                  {path ? (
                    <svg className="spark" viewBox="0 0 60 18" aria-hidden="true">
                      <path d={path} />
                    </svg>
                  ) : null}{' '}
                  <span className={l.change !== null && l.change < 0 ? 'down' : 'up'}>{change}</span>
                </td>
                <td className="num">
                  {formatCount((kind === 'item' ? l.listings : l.volume) ?? 0)} {lowSupport(l) ? <span className="few">Few trades</span> : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function MarketView() {
  const [index, setIndex] = useState<PriceIndex | null | undefined>(undefined);
  const [files, setFiles] = useState<Record<string, PriceFile | null>>({});
  const [group, setGroup] = useState('currency');
  const [unitId, setUnitId] = useState('auto');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('value');
  const [limit, setLimit] = useState(PAGE);
  const version = usePricesVersion();
  const icons = useIconIndex();

  useEffect(() => {
    let alive = true;
    loadPriceIndex(priceFetch).then((loaded) => alive && (setFiles({}), setIndex(loaded)));
    return () => {
      alive = false;
    };
  }, [version]);

  const ready = index ? index.files.filter((f) => f.ok && f.count > 0) : [];
  const groups = GROUPS.filter((g) => ready.some((f) => groupFor(f.kind, f.type) === g.id));
  const active = groups.find((g) => g.id === group) ?? groups[0];
  // poe.ninja has no unique-item prices right now: show the tab greyed instead of hiding it.
  const noUniques = !!index && !groups.some((g) => g.id === 'uniques') && index.files.some((f) => f.kind === 'item');
  const tabs = noUniques ? [...groups, { id: 'no-uniques', label: 'Uniques', types: [] }] : groups;
  const wanted = ready.filter((f) => f.file === CURRENCY_FILE || (active && groupFor(f.kind, f.type) === active.id)).map((f) => f.file);

  useEffect(() => {
    for (const file of wanted) {
      if (!(file in files)) loadPriceFile(file, priceFetch).then((loaded) => setFiles((prev) => ({ ...prev, [file]: loaded })));
    }
  }, [wanted.join('|'), index]);

  const currency = files[CURRENCY_FILE] ?? null;
  const units = currency ? unitsOf(currency.primary, currency.rates) : [];
  const names = currency ? currency.lines : [];
  const loaded = ready.filter((f) => active && groupFor(f.kind, f.type) === active.id).map((f) => files[f.file]).filter((f): f is PriceFile => !!f);
  const kind = loaded.length > 0 ? loaded[0].kind : 'exchange';
  const rows = filterSort(loaded.flatMap((f) => f.lines), query, sort);

  return (
    <div>
      <SyncBar />
      <PriceStatus />
      {active ? (
        <>
          <div className="market-groups">
            {tabs.map((g) => (
              <button key={g.id} className={g.id === active.id ? 'tab active' : 'tab'} aria-pressed={g.id === active.id} disabled={g.id === 'no-uniques'} title={g.id === 'no-uniques' ? 'poe.ninja has no unique-item prices right now' : undefined} onClick={() => { setGroup(g.id); setLimit(PAGE); }}>
                {g.label}
                {g.id === 'no-uniques' ? <small> no prices yet</small> : null}
              </button>
            ))}
          </div>
          <div className="market-controls">
            <input type="search" placeholder="Search by name" aria-label="Search by name" value={query} onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }} />
            <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="value">Sort: price</option>
              <option value="change">Sort: change</option>
              <option value="volume">Sort: volume or listings</option>
              <option value="name">Sort: name</option>
            </select>
            <select aria-label="Show prices in" value={unitId} onChange={(e) => setUnitId(e.target.value)}>
              <option value="auto">Prices in: best fit</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  Prices in: {unitLabel(u.id, names)}
                </option>
              ))}
            </select>
          </div>
          {loaded.length === 0 ? <p>Loading prices...</p> : null}
          {loaded.length > 0 && rows.length === 0 ? <p>Nothing matches that search.</p> : null}
          {rows.length > 0 ? <MarketTable lines={rows.slice(0, limit)} kind={kind} units={units} unitId={unitId} names={names} icons={icons} /> : null}
          {rows.length > limit ? <button className="tab" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, rows.length - limit)} more</button> : null}
          <p className="note">Prices: <a href="https://poe.ninja" target="_blank" rel="noreferrer">poe.ninja</a> {"(https://poe.ninja)"}. They are estimates. Lists are built from the saved price files, so new items appear after the next hourly update.</p>
        </>
      ) : null}
    </div>
  );
}
