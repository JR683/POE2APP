// LOOT1: the Loot Tracker page (approved mockup LOOT, variant B). You type in your drops; prices come from the app's own saved lists.
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import ItemIcon, { useIconIndex } from './ItemIcon';
import { loadPriceData } from './itemCheck';
import { formatAmount as f } from './marketLib';
import { usePricesVersion } from './PriceSync';
import { addDrop, backupText, dropCount, duration, exPerDivine, fromDivine, loadLoot, lootPrices, mapTotal, mergeLoot, newMap, perHour, readBackup, removeDrop, renameSession, saveLoot, sessionMs, sessionTotal, startSession, stopSession, suggest, topDrops } from './lootLib';
import type { LootData, LootPrice } from './lootLib';
import { LootMapSwitch } from './GameLog';
import { setGlogSettings, useGameLog } from './gameLogFile';
import { LOOT_EVENT } from './gameLogLib';

const QUICK = ['Exalted Orb', 'Divine Orb', 'Chaos Orb', 'Vaal Orb'];
const clock = (t: number): string => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const timer = (ms: number): string => `${Math.floor(ms / 3600000)}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
interface Props { data: LootData; now: number; rate: number | null; prices: Map<string, LootPrice>; onChange: (next: LootData) => void }

export function LootView({ data, now, rate, prices, onChange }: Props) {
  const icons = useIconIndex();
  const glog = useGameLog();
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('ex');
  const [view, setView] = useState('');
  const [note, setNote] = useState('');
  const cur = data.current;
  const shown = data.past.find((s) => s.id === view) ?? cur;
  const live = shown === cur;
  const known = prices.get(name.trim());
  const div = (ex: number): string => (rate ? `${f(ex / rate)} div` : '?');
  const pick = (n: string) => {
    setName(n);
    const p = prices.get(n.trim());
    if (p) setValue(f(unit === 'div' && rate ? p.ex / rate : p.ex).replace(/,/g, ''));
  };
  const add = (n: string, q: number, each: number | null, unique: boolean) => {
    if (!n.trim() || !(q >= 1) || each === null || !(each >= 0)) return setNote('Type an item name, how many, and a value.');
    onChange(addDrop(data, { name: n, qty: q, ex: each, unique }, Date.now()));
    setNote('');
    setView('');
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    add(name, Math.round(Number(qty)), !value.trim() ? null : unit === 'div' ? fromDivine(Number(value), rate) : Number(value), !!known?.unique);
    setName(''); setQty('1'); setValue('');
  };
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([backupText(data, new Date())], { type: 'application/json' }));
    a.download = `poe2app-loot-${new Date().toLocaleDateString('en-CA')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const load = async (file: File | undefined) => {
    const got = file && file.size < 5000000 ? readBackup(await file.text()) : null;
    if (!got) return setNote('That file is not a Loot Tracker backup.');
    const r = mergeLoot(data, got);
    onChange(r.data);
    setNote(`Backup read: ${r.added} session(s) added.`);
  };
  const total = shown ? sessionTotal(shown) : 0;
  const ms = shown ? sessionMs(shown, now) : 0;
  const hour = perHour(total, ms);
  const maps = shown ? shown.maps.length : 0;
  const top = shown ? topDrops(shown) : [];
  const icon = (n: string, u?: boolean) => <span className="mk-name"><ItemIcon name={n} unique={u} index={icons} /><span>{n}</span></span>;
  return (
    <div className="def loot">
      <div className="lt-head">
        <div><h2>Loot Tracker</h2><p className="def-sub">Write down what dropped, see what a session was worth.</p></div>
        <span className="chip chip-new">Saved in this browser only</span>
      </div>
      <div className="lt-bar">
        <span className="lt-live">{cur ? <span className="lt-dot" aria-hidden="true"></span> : null}{cur ? 'Session running' : 'No session running'}</span>
        {cur ? <>
          <input className="lt-sname" aria-label="Session name" value={cur.name} maxLength={60} onChange={(e) => onChange(renameSession(data, e.target.value))} />
          <span className="lt-timer">{timer(sessionMs(cur, now))}</span><span className="muted">started {clock(cur.start)}</span>
          <span className="lt-grow"></span>
          <button type="button" className="off-btn" onClick={() => onChange(newMap(data, Date.now()))}>+ New map</button>
          <button type="button" className="off-btn lt-stop" onClick={() => onChange(stopSession(data, Date.now()))}>Stop session</button>
        </> : <><span className="lt-grow"></span><button type="button" className="off-btn" onClick={() => { onChange(startSession(data, '', Date.now())); setView(''); }}>Start session</button></>}
      </div>
      <section className="card def-card">
        <h3>Add a drop <span className="lt-h3r">{cur ? `goes into ${cur.maps[cur.maps.length - 1].name}` : 'starts a session'}</span></h3>
        <div className="lt-quick">
          <span className="muted">Quick add:</span>
          {QUICK.filter((q) => prices.has(q)).map((q) => <button type="button" key={q} onClick={() => add(q, 1, prices.get(q)?.ex ?? null, false)}><ItemIcon name={q} index={icons} />{q} <small>+1</small></button>)}
        </div>
        <form className="lt-add" onSubmit={submit}>
          <label className="lt-f">Item name<input list="lt-names" value={name} maxLength={80} onChange={(e) => pick(e.target.value)} /></label>
          <datalist id="lt-names">{suggest(prices, name).map((n) => <option key={n} value={n} />)}</datalist>
          <label className="lt-f">How many<input type="number" min="1" step="1" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          <div className="lt-f">
            <label htmlFor="lt-value">Value each</label>
            <div className="lt-val">
              <input id="lt-value" type="number" min="0" step="any" value={value} onChange={(e) => setValue(e.target.value)} />
              <select aria-label="Value in" value={unit} onChange={(e) => setUnit(e.target.value)}><option value="ex">Exalted</option>{rate ? <option value="div">Divine</option> : null}</select>
            </div>
            <small className="muted">{known ? 'Auto from saved prices, you can change it' : name.trim() ? 'No saved price: type its value yourself' : 'Filled in from saved prices'}</small>
          </div>
          <button type="submit" className="off-btn">+ Add drop</button>
        </form>
        {note ? <p className="def-hint">{note}</p> : null}
      </section>
      <div className="lt-cwrap">
        <div className="def">
          <section className="card def-card">
            <h3>{live ? 'Drops this session' : `Drops in ${shown?.name}`} <span className="lt-h3r">grouped by map</span>{live ? null : <button type="button" className="lt-link" onClick={() => setView('')}>Back to now</button>}</h3>
            {shown && dropCount(shown) ? (
              <div className="table-wrap"><table className="lt-t">
                <thead><tr><th>Time</th><th>Item</th><th className="num">Qty</th><th className="num">Value</th><th className="num">In Divine</th><th></th></tr></thead>
                <tbody>{shown.maps.filter((m) => m.drops.length).map((m) => [
                  <tr className="lt-grp" key={m.id}><td colSpan={6}>{m.name} {'\u00B7'} {clock(m.start)} to {m.end ? clock(m.end) : 'now'}<span className="lt-r">{f(mapTotal(m))} ex <small>({div(mapTotal(m))})</small></span></td></tr>,
                  ...m.drops.map((d) => (
                    <tr key={d.id}><td className="muted">{clock(d.at)}</td><td>{icon(d.name, d.unique)}</td><td className="num">{d.qty}</td><td className="num">{f(d.qty * d.ex)} ex</td><td className="num">{div(d.qty * d.ex)}</td>
                      <td>{live ? <button type="button" className="lt-link" aria-label={`Remove ${d.name}`} onClick={() => onChange(removeDrop(data, d.id))}>{'\u00D7'}</button> : null}</td></tr>
                  )),
                ])}</tbody>
              </table></div>
            ) : <p className="soon">No drops yet. Add one above, or press a Quick add button.</p>}
          </section>
          <section className="card def-card">
            <h3>Past sessions <span className="lt-h3r">{data.past.length} saved</span></h3>
            {data.past.length ? (
              <div className="table-wrap"><table className="lt-t">
                <thead><tr><th>Started</th><th>Length</th><th className="num">Maps</th><th className="num">Total</th><th className="num">Per hour</th><th>Top drop</th><th></th></tr></thead>
                <tbody>{data.past.map((s) => {
                  const h = perHour(sessionTotal(s), sessionMs(s, now));
                  const best = topDrops(s, 1)[0];
                  return (
                    <tr key={s.id}><td>{new Date(s.start).toLocaleDateString([], { month: 'short', day: 'numeric' })}, {clock(s.start)}<small className="lt-sm">{s.name}</small></td><td>{duration(sessionMs(s, now))}</td><td className="num">{s.maps.length}</td><td className="num">{f(sessionTotal(s))} ex</td><td className="num">{h === null ? '?' : `${f(h)} ex/h`}</td>
                      <td>{best ? `${best.name} \u00D7${best.qty}` : 'none'}</td><td><button type="button" className="lt-link" onClick={() => setView(s.id)}>Open</button></td></tr>
                  );
                })}</tbody>
              </table></div>
            ) : <p className="soon">Stopped sessions show here.</p>}
          </section>
        </div>
        <div className="def">
          <section className="card def-card">
            <h3>{live ? 'This session' : shown?.name}</h3>
            <div className="tiles lt-tiles">
              <div className="tile"><div className="k">Session value</div><div className="big">{f(total)} ex</div><small>{div(total)}</small></div>
              <div className="tile"><div className="k">Per hour</div><div className="big">{hour === null ? '?' : `${f(hour)} ex`}</div><small>{hour === null ? 'after one minute' : div(hour)}</small></div>
              <div className="tile"><div className="k">Maps</div><div className="big">{maps}</div><small>{maps ? `${f(total / maps)} ex per map` : 'none yet'}</small></div>
              <div className="tile"><div className="k">Drops</div><div className="big">{shown ? dropCount(shown) : 0}</div><small>{duration(ms)}</small></div>
            </div>
            <h4 className="lt-h4">Top drops</h4>
            {top.length ? <ol className="lt-top">{top.map((d, i) => <li key={d.name}><span className="lt-rank">{i + 1}</span>{icon(d.name, d.unique)}<small className="muted">{'\u00D7'}{d.qty}</small><b>{f(d.ex)} ex</b></li>)}</ol> : <p className="soon">None yet.</p>}
          </section>
          <section className="card def-card gl-loot">
            <h3>Maps from the game log</h3>
            <LootMapSwitch live={glog} set={(v) => setGlogSettings({ lootMaps: v })} />
          </section>
          <p className="def-hint">Everything here is saved in this browser only. Clearing the browser data removes it, so keep a backup file.</p>
          <div className="plan-bar">
            <button type="button" className="off-btn quiet" onClick={save}>Save a backup file</button>
            <label className="off-btn quiet lt-file">Load backup<input type="file" accept=".json,application/json" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LootTracker() {
  const [data, setData] = useState<LootData>(() => loadLoot());
  const [now, setNow] = useState(() => Date.now());
  const [prices, setPrices] = useState<Map<string, LootPrice>>(new Map());
  const [rate, setRate] = useState<number | null>(null);
  const version = usePricesVersion();
  useEffect(() => {
    let live = true;
    Promise.all([loadPriceData('exchange'), loadPriceData('item')]).then((lists) => {
      if (live) { setPrices(lootPrices(lists)); setRate(exPerDivine(lists[0])); }
    });
    return () => { live = false; };
  }, [version]);
  useEffect(() => {
    if (!data.current) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [!!data.current]);
  useEffect(() => {
    const reload = () => setData(loadLoot());
    window.addEventListener(LOOT_EVENT, reload);
    return () => window.removeEventListener(LOOT_EVENT, reload);
  }, []);
  const change = (next: LootData) => { setData(next); saveLoot(next); setNow(Date.now()); };
  return <LootView data={data} now={now} rate={rate} prices={prices} onChange={change} />;
}
