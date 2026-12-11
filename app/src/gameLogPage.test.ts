// GLOG1b: the Game Log page (variant C) from sample data: connected, not connected, and no file picker in this browser.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GameLogView } from './GameLog';
import type { GlogActions } from './GameLog';
import { applyEvents, emptyGlog, parseLine } from './gameLogLib';
import type { GlogLive, LogEvent } from './gameLogLib';

const P = '2026/12/11 20:00:00 1 ab [INFO Client 1] ';
const at = (m: number, s: string): string => P.replace('20:00', `20:${String(m).padStart(2, '0')}`) + s;
const T = new Date(2026, 11, 11, 20, 0, 0).getTime();
const lines = [at(0, ': ExampleChar (Witch) is now level 84')];
for (let i = 1; i <= 10; i++) lines.push(at(i * 4, `Generating level 80 area "MapX" with seed ${i}`), at(i * 4, `[SCENE] Set Source [Example Map ${i}]`));
lines.push(at(41, ': ExampleChar has been slain.'));
const ev = lines.map(parseLine).filter((e): e is LogEvent => e !== null);
const data = applyEvents(applyEvents(emptyGlog(), ev.slice(0, 1), false).data, ev.slice(1), true).data;
const noop = (): void => undefined;
const act: GlogActions = { pick: noop, reconnect: noop, disconnect: noop, newRun: noop, finish: noop, settings: noop, dismiss: noop };
const live: GlogLive = { status: 'live', file: 'Client.txt', lastNew: T + 41 * 60000, error: '', data, whispers: [{ at: T + 42 * 60000, dir: 'from', name: 'ExampleBuyer', text: 'Hi, I would like to buy your item' }] };
const page = (l: GlogLive): string => renderToStaticMarkup(createElement(GameLogView, { live: l, now: T + 44 * 60000, act }));

describe('GLOG1b Game Log page', () => {
  it('draws variant C connected: Now, XP check, run timeline, deaths, summary, options and the whisper notice', () => {
    const html = page(live);
    for (const t of ['Connected, live', 'Client.txt', 'Example Map 10', 'Your level', '84', 'Full XP.', 'community wiki, to be checked against 1.0', 'Run running', '0:40:00', 'Show all 10 zones (2 earlier)', 'You were slain', 'Death log', '1 this run', 'Levels gained', 'Start a new Loot Tracker map on each new map zone', 'New whisper', 'ExampleBuyer', 'never replies or invites', 'Campaign map: after the 1.0 data update', 'gl-cols']) expect(html).toContain(t);
    expect(html).not.toContain('Connect your log file');
    expect(html).not.toContain('<b>Example Map 2</b>');
    expect(html).toContain('<b>Example Map 3</b>');
  });
  it('shows the plain not-connected help, the saved-file reconnect and the unsupported message', () => {
    const none = page({ ...live, status: 'none', file: '', whispers: [], data: emptyGlog() });
    for (const t of ['Not connected', 'Pick Client.txt', 'Connect your log file', 'logs', 'Client.txt', 'Not drops', 'Nothing is sent anywhere', 'none yet', 'Shows here once the log gives', 'Finished runs show here.']) expect(none).toContain(t);
    expect(page({ ...live, status: 'saved' })).toContain('Reconnect');
    const no = page({ ...live, status: 'unsupported' });
    expect(no).toContain('Use Chrome, Edge or Opera');
    expect(no).not.toContain('Pick Client.txt\u2026');
    expect(page({ ...live, status: 'stale', error: '' })).toContain('Stopped updating');
  });
});
