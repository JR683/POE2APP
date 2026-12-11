// GLOGFIX1: Game Log hard link help, the plain message when the file picker refuses, and the timers that stop when the log goes quiet.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GameLogView } from './GameLog';
import type { GlogActions } from './GameLog';
import { LINK_DELETE, LINK_DIR, LINK_MAKE, pickError } from './gameLogHelp';
import { QUIET_MS, applyEvents, emptyGlog, lastLineTime, lineTime, logClock, parseLine } from './gameLogLib';
import type { GlogLive, LogEvent } from './gameLogLib';

const P = '2026/12/11 20:00:00 1 ab [INFO Client 1] ';
const T0 = new Date(2026, 11, 11, 20, 0, 0).getTime();
const HOUR = 3600000;
const noop = (): void => undefined;
const act: GlogActions = { pick: noop, reconnect: noop, disconnect: noop, newRun: noop, finish: noop, settings: noop, dismiss: noop };
const zone = parseLine(P + '[SCENE] Set Source [Test Zone]') as LogEvent;
const data = applyEvents(emptyGlog(), [zone], true).data;
const live: GlogLive = { status: 'live', file: 'Client.txt', lastNew: T0, error: '', data, whispers: [] };
const page = (now: number, l: GlogLive): string => renderToStaticMarkup(createElement(GameLogView, { live: l, now, act }));
const err = (name: string, message = ''): Error => Object.assign(new Error(message), { name });

describe('GLOGFIX1 Game Log', () => {
  it('shows the hard link steps instead of Program Files paths to pick', () => {
    expect(LINK_DIR).toContain('New-Item -ItemType Directory -Force');
    expect(LINK_MAKE).toContain('-ItemType HardLink');
    expect(LINK_MAKE).toContain('$env:USERPROFILE');
    expect(LINK_MAKE).not.toMatch(/jerry/i);
    expect(LINK_DELETE).toContain('Remove-Item');
    const none = page(T0, { ...live, status: 'none', file: '', lastNew: null, data: emptyGlog() });
    for (const t of ['hard link', 'New-Item -ItemType HardLink', 'PoE2Log', 'same drive', 'Change the', 'Remove-Item', 'Pick Client.txt']) expect(none).toContain(t);
    expect(none).not.toContain('open the game folder, then');
  });
  it('turns a refused file picker into one plain message', () => {
    const blocked = pickError(err('SecurityError'));
    expect(blocked).toContain('hard link');
    expect(pickError(err('NotAllowedError'))).toBe(blocked);
    expect(pickError(err('Error', 'The folder contains system files'))).toBe(blocked);
    expect(pickError(err('AbortError'))).toContain('No file was picked');
    expect(pickError(err('TypeError', 'boom'))).not.toContain('boom');
    expect(pickError('odd')).toContain('hard link');
  });
  it('reads the time of a log line and of the last line that has one', () => {
    expect(lineTime(P + ': hello')).toBe(T0);
    expect(lineTime('no time here')).toBeNull();
    expect(lastLineTime([P + 'a', P.replace('20:00:00', '20:01:00') + 'b', 'junk'])).toBe(T0 + 60000);
    expect(lastLineTime([])).toBeNull();
  });
  it('stops the clock at the last line once the log has been quiet for QUIET_MS', () => {
    expect(QUIET_MS).toBe(300000);
    expect(logClock(null, T0 + HOUR)).toEqual({ at: T0 + HOUR, quiet: false });
    expect(logClock(T0, T0 + QUIET_MS)).toEqual({ at: T0 + QUIET_MS, quiet: false });
    expect(logClock(T0, T0 + QUIET_MS + 1)).toEqual({ at: T0, quiet: true });
  });
  it('keeps Time in zone counting while lines arrive and freezes it when the game looks closed', () => {
    const busy = page(T0 + HOUR, { ...live, lastNew: T0 + HOUR - 60000 });
    for (const t of ['Time in zone', '1:00:00']) expect(busy).toContain(t);
    expect(busy).not.toContain('Last seen in zone');
    const shut = page(T0 + 3 * HOUR, { ...live, lastNew: T0 + 600000 });
    for (const t of ['Last seen in zone', '10:00', 'The game looks closed']) expect(shut).toContain(t);
    expect(shut).not.toContain('Time in zone');
    expect(shut).not.toContain('3:00:00');
    const old = page(T0 + 3 * HOUR, { ...live, lastNew: T0 + 3 * HOUR - 1000, lastLine: T0 + 900000 });
    expect(old).toContain('Last seen in zone');
    expect(old).toContain('15:00');
  });
});
