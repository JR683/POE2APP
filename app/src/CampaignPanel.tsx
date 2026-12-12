// P13b: the campaign tracker on the Game Log page: act and chapter, zone, monster level, level check, story milestones and one-time permanent rewards as
// icons with hover notes, ticks saved in this browser, and a small pop-out window (Document Picture-in-Picture) with the same live view. Nothing leaves the browser.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ACTS } from './campaignData';
import type { IconId } from './campaignData';
import { CAMPAIGN_KEY, campaignView, cleanChecked, toggleChecked } from './campaignLib';
import type { BuffItem, CampaignView, MilestoneItem } from './campaignLib';
import type { GlogData } from './gameLogLib';

type Item = MilestoneItem | BuffItem;
type PipApi = { requestWindow: (o: { width: number; height: number }) => Promise<Window> };
export const NO_PIP = 'Pop-out needs Chrome or Edge 116 or newer: this browser has no Document Picture-in-Picture.';
const PATH: Record<IconId, string> = {
  town: 'M3 11 12 3l9 8v10H3z M9 21v-6h6v6',
  boss: 'M12 3a8 8 0 0 0-5 14v4h10v-4A8 8 0 0 0 12 3z M9 12h.01 M15 12h.01 M10 21v-3 M14 21v-3',
  trial: 'M4 21h16 M6 21V9 M18 21V9 M3 9l9-6 9 6',
  final: 'M12 2l3 7 7 .6-5.3 4.6 1.6 7L12 17.6 5.7 21.2l1.6-7L2 9.6 9 9z',
  spirit: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 3-7 1 2 2 2 3-5z',
  resist: 'M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z',
  life: 'M12 21S3 14.5 3 8.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 9 2.5C21 14.5 12 21 12 21z',
  mana: 'M12 2c4 5 7 8 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12z',
  passive: 'M12 2l8 10-8 10L4 12z',
  charm: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8v8 M8 12h8',
  tattoo: 'M5 20l7-16 7 16z M9 14h6',
  flask: 'M9 2h6 M10 2v6L4 20a1 1 0 0 0 1 2h14a1 1 0 0 0 1-2l-6-12V2',
  lesson: 'M4 5h16v14H4z M12 5v14',
  threshold: 'M13 2 4 14h7l-1 8 10-13h-7z',
};
export const tipText = (x: Item): string => x.title + (x.zone ? ' (' + x.zone + ')' : '') + ': ' + x.tooltip + (x.auto ? ' Done: you entered it.' : x.done ? ' Done.' : ' Not done yet.');
const stateText = (v: CampaignView): string => (v.state === 'ok' ? 'Full XP' : v.state === 'under' ? 'Area above you: reduced XP' : v.state === 'over' ? 'Area below you: reduced XP' : 'needs your level and an area level');
const pipApi = (): PipApi | null => (typeof window === 'undefined' ? null : (window as unknown as { documentPictureInPicture?: PipApi }).documentPictureInPicture ?? null);
const store = (): Storage | null => {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
};
const load = (): string[] => {
  try {
    return cleanChecked(JSON.parse(store()?.getItem(CAMPAIGN_KEY) ?? 'null'));
  } catch {
    return [];
  }
};
const save = (ids: string[]): void => {
  try {
    store()?.setItem(CAMPAIGN_KEY, JSON.stringify(ids));
  } catch {
    return;
  }
};

function Pill({ x, label, tick }: { x: Item; label: boolean; tick: (id: string) => void }) {
  const cls = ['cmp-ic', x.done ? 'done' : '', x.here ? 'here' : '', 'kind' in x && x.kind === 'item-buff' ? 'item' : '', 'check' in x && x.check ? 'check' : '', x.auto ? 'auto' : ''].filter(Boolean).join(' ');
  const tip = tipText(x);
  return (
    <button type="button" className={cls} title={tip} aria-label={tip} aria-pressed={x.done} disabled={x.auto} onClick={() => tick(x.id)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATH[x.icon]} /></svg>
      {label ? <span className="cmp-lbl">{x.title}</span> : null}
    </button>
  );
}

export function Compact({ view, tick }: { view: CampaignView; tick: (id: string) => void }) {
  return (
    <div className="cmp-mini">
      <b>{view.act ? 'Act ' + view.act + ': ' + view.chapter : 'Not in the campaign'}</b>
      <div>{view.zone ?? 'no zone yet'}</div>
      <div>Monster level {view.monsterLevel ?? '?'}, you {view.charLevel ?? '?'} <span className={'cmp-st ' + view.state}>{stateText(view)}</span></div>
      {view.attention.length ? <div className="cmp-attn">{view.attention.length} waiting in this zone</div> : null}
      <div className="cmp-row">{view.milestones.map((x) => <Pill key={x.id} x={x} label={false} tick={tick} />)}</div>
      <div className="cmp-row">{view.buffs.map((x) => <Pill key={x.id} x={x} label={false} tick={tick} />)}</div>
    </div>
  );
}

export default function CampaignPanel({ data }: { data: GlogData }) {
  const [checked, setChecked] = useState<string[]>(load);
  const [sel, setSel] = useState<number | null>(null);
  const [pip, setPip] = useState<Window | null>(null);
  const [msg, setMsg] = useState('');
  const entered = useMemo(() => Array.from(new Set([...(data.run?.splits ?? []), ...data.past.flatMap((r) => r.splits)].map((s) => s.zone))), [data.run, data.past]);
  const view = useMemo(() => campaignView(data, checked, entered), [data, checked, entered]);
  useEffect(() => () => pip?.close(), [pip]);
  const tick = (id: string): void => {
    const next = toggleChecked(checked, id);
    setChecked(next);
    save(next);
  };
  const open = async (): Promise<void> => {
    const api = pipApi();
    if (!api) return setMsg(NO_PIP);
    try {
      const w = await api.requestWindow({ width: 340, height: 220 });
      w.document.title = 'POE2APP campaign';
      const st = w.document.createElement('style');
      st.textContent = Array.from(document.styleSheets).map((s) => {
        try {
          return Array.from(s.cssRules).map((r) => r.cssText).join(' ');
        } catch {
          return '';
        }
      }).join(' ');
      w.document.head.appendChild(st);
      w.document.body.className = 'cmp-pip';
      w.addEventListener('pagehide', () => setPip(null));
      setPip(w);
      setMsg('');
    } catch {
      setMsg('The pop-out window could not open. Press the button again.');
    }
  };
  const act = sel ?? view.act ?? 1;
  const info = ACTS.find((a) => a.act === act);
  const ms = view.allMilestones.filter((m) => m.act === act);
  const bf = view.allBuffs.filter((b) => b.act === act);
  const n = (xs: Item[]): string => xs.filter((x) => x.done).length + '/' + xs.length;
  const c = view.counts;
  return (
    <section className="card def-card cmp" aria-label="Campaign tracker">
      <h3>Campaign <span className="lt-h3r">{c.milestonesAll.done}/{c.milestonesAll.total} milestones, {c.buffsAll.done}/{c.buffsAll.total} rewards</span></h3>
      <div className="cmp-tiles">
        <div className="tile"><div className="k">Story</div><div className="big">{view.act ? 'Act ' + view.act : 'none'}</div><small>{view.chapter ?? 'Not in the campaign'}</small></div>
        <div className="tile"><div className="k">Zone</div><div className="big cmp-zn">{view.zone ?? 'none yet'}</div><small>{view.act ? (view.source === 'zone' ? 'known campaign zone' : 'act guessed from the area level') : 'a map, hideout or unknown zone'}</small></div>
        <div className="tile"><div className="k">Monster level</div><div className="big">{view.monsterLevel ?? '?'}</div><small>{view.levelSource === 'log' ? 'from your log' : view.levelSource === 'table' ? 'from the zone list' : ''}</small></div>
        <div className="tile"><div className="k">Your level</div><div className="big">{view.charLevel ?? '?'}</div><small>{view.char || 'from a level-up line'}</small></div>
        <div className="tile"><div className="k">Level check</div><div className={'big cmp-st ' + view.state}>{view.delta === null ? '?' : (view.delta > 0 ? '+' : '') + view.delta}</div><small>{stateText(view)}</small></div>
      </div>
      {view.attention.length ? <div className="cmp-attn" role="status"><b>Waiting in this zone</b> {view.attention.map((x) => x.title).join(', ')}</div> : null}
      <div className="cmp-acts" role="group" aria-label="Act">
        {ACTS.map((a) => <button type="button" key={a.act} className={a.act === act ? 'off-btn on' : 'off-btn quiet'} aria-pressed={a.act === act} title={a.chapter} onClick={() => setSel(a.act === view.act ? null : a.act)}>Act {a.act}</button>)}
        <span className="muted">{info ? info.chapter + ', town ' + info.town + ', area levels ' + info.lo + ' to ' + info.hi : ''}</span>
      </div>
      <div className="cmp-h">Story milestones <span className="lt-h3r">{n(ms)}</span></div>
      <div className="cmp-row">{ms.map((x) => <Pill key={x.id} x={x} label tick={tick} />)}</div>
      <div className="cmp-h">One-time permanent rewards <span className="lt-h3r">{n(bf)}, passive points {c.passivePoints.done}/{c.passivePoints.total}, Spirit {c.spirit.done}/{c.spirit.total}</span></div>
      <div className="cmp-row">{bf.map((x) => <Pill key={x.id} x={x} label tick={tick} />)}</div>
      <p className="def-hint">Solid border: a stat reward. Dashed border: an item you use (skull, tattoo, relic). Question mark: reported by one guide only. Towns tick by themselves; everything else is ticked by you, because Client.txt does not log quest turn-ins. Ticks are saved in this browser only.</p>
      <div className="cmp-pipbar">
        <button type="button" className="off-btn" disabled={!pipApi()} onClick={() => (pip ? pip.close() : void open())}>{pip ? 'Close PiP' : 'Pop out PiP'}</button>
        <span className="muted">{msg || (pipApi() ? 'A small always-on-top window with this act, zone and levels.' : NO_PIP)}</span>
      </div>
      {pip ? createPortal(<Compact view={view} tick={tick} />, pip.document.body) : null}
    </section>
  );
}
