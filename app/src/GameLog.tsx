// GLOG1b: the Game Log page (approved mockup GLOG, variant C, with wider columns that stack on narrow windows).
// It reads only the Client.txt Jerry picks himself; no memory or screen reading, nothing sent to the game or anywhere else.
import { useEffect, useState } from 'react';
import { LINK_DELETE, LINK_DIR, LINK_MAKE } from './gameLogHelp';
import { deathName, logClock, runSummary, xpCheck } from './gameLogLib';
import type { GlogLive, GlogSettings, Run } from './gameLogLib';
import { dismissWhisper, disconnectLog, pickLog, reconnectLog, setGlogSettings, startNewRun, stopRun, useGameLog } from './gameLogFile';

export interface GlogActions { pick: () => void; reconnect: () => void; disconnect: () => void; newRun: () => void; finish: () => void; settings: (s: Partial<GlogSettings>) => void; dismiss: (at: number) => void }
const SHOWN = 8;
const clock = (t: number): string => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const two = (n: number): string => String(n).padStart(2, '0');
const hms = (ms: number): string => `${Math.floor(ms / 3600000)}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)}`;
const mins = (ms: number): string => (ms >= 3600000 ? hms(ms) : `${Math.floor(ms / 60000)}:${two(Math.floor(ms / 1000) % 60)}`);
const day = (t: number): string => `${new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${clock(t)}`;

function Switch({ on, label, note, set }: { on: boolean; label: string; note: string; set: (v: boolean) => void }) {
  return (
    <div className="gl-opt">
      <button type="button" role="switch" aria-checked={on} aria-label={label} className={on ? 'gl-sw on' : 'gl-sw'} onClick={() => set(!on)}></button>
      <div className="gl-grow">{label}<small>{note}</small></div>
      <span className={on ? 'gl-swl gl-on' : 'gl-swl'}>{on ? 'On' : 'Off'}</span>
    </div>
  );
}
export function LootMapSwitch({ live, set }: { live: GlogLive; set: (v: boolean) => void }) {
  const on = live.status === 'live' || live.status === 'stale';
  return <Switch on={live.data.settings.lootMaps} label="Start a new Loot Tracker map on each new map zone" note={`Only while a Loot Tracker session runs; towns and hideouts never start a map. ${on ? 'Game log connected.' : 'Connect your Client.txt on the Game Log page first.'}`} set={set} />;
}

import CampaignPanel from './CampaignPanel';
function Conn({ live, act }: { live: GlogLive; act: GlogActions }) {
  return <><ConnBar live={live} act={act} /><CampaignPanel data={live.data} /></>;
}
function ConnBar({ live, act }: { live: GlogLive; act: GlogActions }) {
  const s = live.status;
  const dot = s === 'live' ? 'gl-dot' : s === 'stale' ? 'gl-dot warn' : 'gl-dot off';
  const title = s === 'live' ? 'Connected, live' : s === 'stale' ? 'Stopped updating' : s === 'unsupported' ? 'Not available in this browser' : 'Not connected';
  const text = s === 'live' ? `re-read every 1.5 seconds \u00B7 last new line ${live.lastNew ? clock(live.lastNew) : '?'}`
    : s === 'stale' ? live.error || `No new lines since ${live.lastNew ? clock(live.lastNew) : '?'}. The game may be closed, or it writes to another file.`
    : s === 'saved' ? `${live.file} was used last time. Press Reconnect and allow reading when the browser asks.`
    : s === 'unsupported' ? 'This browser cannot keep reading a file. Use Chrome, Edge or Opera on a computer.' : 'Pick your Client.txt to start. Nothing is read until you do.';
  return (
    <div className={s === 'stale' ? 'gl-conn stale' : 'gl-conn'}>
      <span className="gl-state"><span className={dot} aria-hidden="true"></span>{title}</span>
      {s === 'live' || s === 'stale' ? <span className="gl-file">{live.file}</span> : null}
      <span className="muted gl-text">{text}</span>
      <span className="gl-grow"></span>
      <span className="gl-btns">
        {s === 'saved' ? <button type="button" className="off-btn" onClick={act.reconnect}>Reconnect</button> : null}
        {s === 'none' ? <button type="button" className="off-btn" onClick={act.pick}>Pick Client.txt{'\u2026'}</button> : null}
        {s === 'live' || s === 'stale' || s === 'saved' ? <button type="button" className="off-btn quiet" onClick={act.pick}>Pick another file{'\u2026'}</button> : null}
        {s === 'live' || s === 'stale' || s === 'saved' ? <button type="button" className="off-btn quiet" onClick={act.disconnect}>Disconnect</button> : null}
      </span>
      {live.error && s !== 'stale' ? <p className="def-hint gl-wide">{live.error}</p> : null}
    </div>
  );
}

function Help() {
  return (
    <section className="card def-card gl-help">
      <div>
        <h3>Connect your log file</h3>
        <ol className="gl-steps">
          <li>Browsers will not open a file under <b>Program Files</b>, and a shortcut or folder junction does not help. Make a <b>hard link</b> to the log in your Documents folder instead. Open PowerShell and run these two lines, one after the other:
            <code className="gl-path">{LINK_DIR}</code>
            <code className="gl-path">{LINK_MAKE}</code>
            Change the <b>Target</b> to where your game is installed. The link and the game must be on the same drive. The game's Client.txt is usually one of these:
            <code className="gl-path">C:\Program Files (x86)\Steam\steamapps\common\Path of Exile 2\logs\Client.txt</code>
            <code className="gl-path">C:\Program Files (x86)\Grinding Gear Games\Path of Exile 2\logs\Client.txt</code></li>
          <li>Press <b>Pick Client.txt</b> and open <b>Documents</b>, then <b>PoE2Log</b>, then <b>Client.txt</b>. Never pick the file under Program Files.</li>
          <li>Allow the browser to read it. The app only reads it, never changes it, and reads the new lines every 1.5 seconds while the app is open.</li>
          <li>Next time, press <b>Reconnect</b> once and allow reading again.</li>
          <li>A game patch can replace Client.txt and break the link. If the page stops updating after a patch, delete the old link and run the second line again:
            <code className="gl-path">{LINK_DELETE}</code></li>
        </ol>
      </div>
      <div>
        <h3>What is read</h3>
        <ul className="gl-read">
          <li><b>Zone changes</b> and the area level the log gives.</li>
          <li><b>Level-ups</b>: your character name, class and level.</li>
          <li><b>Deaths</b> of your own character.</li>
          <li><b>Whispers</b>, only for a notice here. Their text is not saved.</li>
          <li><b>Not drops</b>: the log does not record them, so the Loot Tracker stays typed in by you.</li>
        </ul>
        <p className="def-hint">Nothing is sent anywhere. The app never reads the game's memory or screen and never presses keys or clicks in the game. It needs an English game client.</p>
      </div>
    </section>
  );
}

function Timeline({ run, now }: { run: Run; now: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? run.splits : run.splits.slice(-SHOWN);
  const skip = run.splits.length - shown.length;
  return (
    <>
      <ul className={all ? 'gl-tl gl-all' : 'gl-tl'}>
        {shown.map((s, i) => {
          const cur = skip + i === run.splits.length - 1 && run.end === null;
          const dead = run.deaths.filter((x) => x.at >= s.start && (s.end === null || x.at < s.end));
          return [
            <li key={s.start} className={cur ? 'cur' : undefined}><div className="row"><b>{s.zone}</b><span>{mins((s.end ?? now) - s.start)}</span></div><small>{clock(s.start)}{s.level ? ` \u00B7 area level ${s.level}` : ''}{s.map ? ' \u00B7 map' : s.town ? ' \u00B7 town' : ''}{cur ? ' \u00B7 now' : ''}</small></li>,
            ...dead.map((x) => <li key={`d${x.at}`} className="death"><div className="row"><span className="gl-d">{'\u2620'} You were slain</span><span>{clock(x.at)}</span></div><small>level {x.level ?? '?'}</small></li>),
          ];
        })}
      </ul>
      {run.splits.length > SHOWN ? <button type="button" className="lt-link gl-more" onClick={() => setAll(!all)}>{all ? `Show the latest ${SHOWN}` : `Show all ${run.splits.length} zones (${skip} earlier)`}</button> : null}
    </>
  );
}

const ACT: GlogActions = { pick: () => void pickLog(), reconnect: () => void reconnectLog(), disconnect: () => void disconnectLog(), newRun: startNewRun, finish: stopRun, settings: setGlogSettings, dismiss: dismissWhisper };
export default function GameLog() {
  const live = useGameLog();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <GameLogView live={live} now={now} act={ACT} />;
}

export function GameLogView({ live, now: wall, act }: { live: GlogLive; now: number; act: GlogActions }) {
  const clk = logClock(live.lastLine ?? live.lastNew, wall);
  const now = Math.max(clk.at, live.data.run?.start ?? 0, live.data.zone?.since ?? 0);
  const d = live.data;
  const z = d.zone;
  const run = d.run;
  const on = live.status === 'live' || live.status === 'stale';
  const xp = xpCheck(d.level, z?.level ?? null);
  const sum = run ? runSummary(run, now) : null;
  const badge = xp?.state === 'ok' ? '\u2713 OK' : xp?.state === 'high' ? '\u25B2 Too high' : '\u25BC Too low';
  const span = xp ? xp.range + 6 : 1;
  const pos = (v: number): string => `${Math.max(0, Math.min(100, ((v - (d.level ?? 0) + span) / (2 * span)) * 100))}%`;
  return (
    <div className="def loot glog">
      <div className="lt-head">
        <div><h2>Game Log</h2><p className="def-sub">Your zone, level, run timer and deaths, read from the Client.txt you pick.</p></div>
        <div className="gl-chips"><span className="chip chip-new">Read in this browser only, nothing sent anywhere</span><button type="button" className="chipbtn" disabled>Campaign map: after the 1.0 data update</button></div>
      </div>
      <Conn live={live} act={act} />
      {live.whispers.map((w) => (
        <div className="gl-whisper" key={w.at} role="status">
          <span className="gl-wi" aria-hidden="true">@</span>
          <div className="gl-grow"><b>New whisper</b> {w.dir === 'from' ? 'from' : 'with'} {w.name} <span className="muted">{'\u00B7'} {clock(w.at)}</span><br />{w.text}</div>
          <span className="muted gl-sm">Notice only: the app never replies or invites.</span>
          <button type="button" className="off-btn quiet" onClick={() => act.dismiss(w.at)}>Dismiss</button>
        </div>
      ))}
      {on ? null : <Help />}
      <div className="gl-cols">
        <div className="def">
          <section className="card def-card">
            <h3>Now <span className="lt-h3r">from your log</span></h3>
            <div className="tiles gl-now">
              <div className="tile gl-span"><div className="k">Current zone</div><div className="big gl-name">{z?.name ?? 'none yet'}</div><small>{z ? `entered ${clock(z.since)}${z.map ? ' \u00B7 map zone' : z.town ? ' \u00B7 town' : ''}` : 'shows after the first zone change'}</small></div>
              <div className="tile"><div className="k">Area level</div><div className="big">{z?.level ?? '?'}</div></div>
              <div className="tile"><div className="k">Your level</div><div className="big">{d.level ?? '?'}</div><small>{d.char || 'from a level-up line'}</small></div>
              <div className="tile gl-span"><div className="k">{clk.quiet ? 'Last seen in zone' : 'Time in zone'}</div><div className="big">{z ? mins(Math.max(0, now - z.since)) : '?'}</div>{clk.quiet ? <small>No new log lines since {clock(clk.at)}. The game looks closed.</small> : null}</div>
            </div>
          </section>
          <section className="card def-card">
            <h3>XP check <span className="lt-h3r">your level and the area level</span></h3>
            {xp && d.level && z?.level ? <>
              <div className="gl-xp"><span className={`gl-badge ${xp.state}`}>{badge}</span><p>Area level {z.level}, your level {d.level}. <b>{xp.state === 'ok' ? 'Full XP.' : 'Reduced XP.'}</b></p></div>
              <div className="gl-scale" aria-hidden="true"><span className="gl-band" style={{ left: pos(xp.lo), width: `calc(${pos(xp.hi)} - ${pos(xp.lo)})` }}></span><span className="gl-you" style={{ left: pos(d.level) }}></span><span className="gl-area" style={{ left: pos(z.level) }}></span></div>
              <p className="def-hint">Full XP from area level {xp.lo} to {xp.hi}: 3 levels, plus 1 for every 16 character levels ({'\u00B1'}{xp.range} at level {d.level}). Rule from the community wiki, to be checked against 1.0.</p>
            </> : <p className="soon">Shows here once the log gives your level and the area level.</p>}
          </section>
        </div>
        <div className="def">
          <section className="card def-card">
            <h3>Run timer <span className="lt-h3r">a split for every zone</span></h3>
            <div className="lt-bar gl-run">
              <span className="lt-live">{run ? <span className="lt-dot" aria-hidden="true"></span> : null}{run ? 'Run running' : 'No run'}</span>
              {run ? <><span className="lt-timer">{hms(now - run.start)}</span><span className="muted">started {clock(run.start)} in {run.splits[0]?.zone ?? '?'}</span></> : <span className="muted">{on ? 'A run starts by itself on the next zone change.' : 'Connect the log; a run starts on the first zone change.'}</span>}
              <span className="lt-grow"></span>
              <span className="gl-btns"><button type="button" className="off-btn" onClick={act.newRun} disabled={!z}>New run</button>{run ? <button type="button" className="off-btn lt-stop" onClick={act.finish}>Finish run</button> : null}</span>
            </div>
            {run ? <Timeline run={run} now={now} /> : <p className="soon">No zones yet.</p>}
          </section>
          <section className="card def-card">
            <h3>Death log <span className="lt-h3r">{run ? `${run.deaths.length} this run` : 'this run'}</span></h3>
            {run?.deaths.length ? (
              <div className="table-wrap"><table className="lt-t"><thead><tr><th>Time</th><th>Zone</th><th className="num">Your level</th></tr></thead>
                <tbody>{run.deaths.map((x) => <tr key={x.at}><td className="muted">{clock(x.at)}</td><td>{x.zone}</td><td className="num">{x.level ?? '?'}</td></tr>)}</tbody></table></div>
            ) : <p className="soon">No deaths{deathName(d) ? ` for ${deathName(d)}` : ''} this run.</p>}
          </section>
        </div>
        <div className="def">
          <section className="card def-card">
            <h3>Session summary</h3>
            <div className="tiles gl-sum">
              <div className="tile"><div className="k">Run time</div><div className="big">{sum ? hms(sum.ms) : '?'}</div><small>{run ? `since ${clock(run.start)}` : 'no run'}</small></div>
              <div className="tile"><div className="k">Zones</div><div className="big">{sum?.zones ?? 0}</div><small>{sum ? `${sum.maps} maps \u00B7 ${sum.towns} town visits` : ''}</small></div>
              <div className="tile"><div className="k">Deaths</div><div className="big">{sum?.deaths ?? 0}</div></div>
              <div className="tile"><div className="k">Levels gained</div><div className="big">{sum?.gained === null || !sum ? '?' : `+${sum.gained}`}</div><small>{run?.from && run.to ? `level ${run.from} to ${run.to}` : ''}</small></div>
            </div>
          </section>
          <section className="card def-card">
            <h3>Options</h3>
            <LootMapSwitch live={live} set={(v) => act.settings({ lootMaps: v })} />
            <Switch on={d.settings.whispers} label="Show a notice when a whisper arrives" note="On this page only. No auto reply, no invites, no sound." set={(v) => act.settings({ whispers: v })} />
            <label className="gl-name">Count deaths of<input value={d.settings.name} maxLength={40} placeholder={d.char || 'your character name'} onChange={(e) => act.settings({ name: e.target.value })} /></label>
            <p className="def-hint">Empty: the name from your level-up lines. Other players and minions are never counted.</p>
          </section>
          <section className="card def-card">
            <h3>Past runs <span className="lt-h3r">{d.past.length} saved</span></h3>
            {d.past.length ? <table className="lt-t"><tbody>{d.past.slice(0, 8).map((r) => <tr key={r.id}><td>{day(r.start)}<small className="lt-sm">{r.splits.length} zones {'\u00B7'} {r.deaths.length} deaths</small></td><td className="num">{hms((r.end ?? now) - r.start)}</td></tr>)}</tbody></table> : <p className="soon">Finished runs show here.</p>}
          </section>
          <p className="def-hint">The log is read in this browser only and never uploaded. Runs and options are saved in this browser only.</p>
        </div>
      </div>
    </div>
  );
}
