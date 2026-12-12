// P13b: the campaign panel on the Game Log page, from sample Client.txt lines: act and chapter, zone and levels, icon notes, the waiting banner and the pop-out.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import CampaignPanel, { Compact, NO_PIP, tipText } from './CampaignPanel';
import { GameLogView } from './GameLog';
import type { GlogActions } from './GameLog';
import { campaignView } from './campaignLib';
import { applyEvents, emptyGlog, parseLine } from './gameLogLib';
import type { GlogData, GlogLive, LogEvent } from './gameLogLib';

const P = '2026/12/12 10:00:03 1 ab [INFO Client 1] ';
const D = '2026/12/12 10:00:02 1 ab [DEBUG Client 1] ';
const at = (lvl: number, zone: string, me: number): string[] => [P + ': Jerry (Witch) is now level ' + me, D + 'Generating level ' + lvl + ' area "X" with seed 5', P + ': You have entered ' + zone + '.'];
const make = (lines: string[]): GlogData => applyEvents(emptyGlog(), lines.map(parseLine).filter((e): e is LogEvent => e !== null), false).data;
const panel = (d: GlogData): string => renderToStaticMarkup(createElement(CampaignPanel, { data: d }));

describe('P13b campaign panel', () => {
  it('shows act and chapter, zone, monster level, your level and the level check', () => {
    const html = panel(make(at(21, 'Keth', 19)));
    for (const t of ['Campaign tracker', 'Act 2', 'Vastiri desert', 'Keth', 'Monster level', '>21<', 'Your level', '>19<', 'Level check', '-2', 'Full XP', 'from your log']) expect(html).toContain(t);
    expect(html).toContain('aria-pressed="true" title="Vastiri desert"');
    expect(panel(make(at(21, 'Keth', 10)))).toContain('Area above you: reduced XP');
    expect(panel(make(at(21, 'Keth', 30)))).toContain('Area below you: reduced XP');
  });

  it('draws milestone and reward icons with hover notes, and marks item rewards and one-guide rewards', () => {
    const html = panel(make(at(21, 'Keth', 19)));
    const m = campaignView(make(at(21, 'Keth', 19)), []);
    const sis = m.allBuffs.find((b) => b.title === 'Sisters of Garukhan');
    expect(sis && html).toContain('title="' + tipText(sis!) + '"');
    expect(html).toContain('aria-label="Defeat Jamanra, the Risen King (The Halani Gates): Story boss in The Halani Gates. Tick it off after the kill. Not done yet."');
    expect(html).toContain('<svg');
    expect(html).toContain('Reach The Ardura Caravan');
    expect(html).toContain('+10% Lightning Resistance');
    expect(panel(make(at(54, 'Oriath Harbour', 54)))).toContain('cmp-ic item check');
    expect(panel(make(at(11, 'Freythorn', 11)))).toContain('cmp-ic here item');
  });

  it('raises a banner for what waits in your zone, and none for a town that ticks itself', () => {
    const html = panel(make(at(10, 'Hunting Grounds', 9)));
    expect(html).toContain('Waiting in this zone');
    expect(html).toContain('The Crowbell');
    expect(panel(make(at(1, 'Clearfell Encampment', 1)))).not.toContain('Waiting in this zone');
    expect(panel(make(at(1, 'Clearfell Encampment', 1)))).toContain('cmp-ic done here auto');
  });

  it('follows no act in a map, and lets you look at Act 1 and the others', () => {
    const html = panel(make(at(80, 'Example Map', 84)));
    expect(html).toContain('Not in the campaign');
    expect(html).toContain('a map, hideout or unknown zone');
    expect(html).toContain('aria-pressed="true" title="Ogham, Ezomyte lands"');
    expect(html.match(/aria-pressed="true" title=/g)).toHaveLength(1);
    expect(panel(emptyGlog())).toContain('none yet');
  });

  it('has a Pop out PiP button and says so when the browser has no Document Picture-in-Picture', () => {
    const html = panel(make(at(21, 'Keth', 19)));
    expect(html).toContain('Pop out PiP');
    expect(html).toContain('disabled=""');
    expect(html).toContain(NO_PIP);
  });

  it('draws the compact pop-out view, and the Game Log page carries the panel under the connection bar', () => {
    const v = campaignView(make(at(10, 'Hunting Grounds', 9)), []);
    const mini = renderToStaticMarkup(createElement(Compact, { view: v, tick: () => undefined }));
    for (const t of ['Act 1: Ogham, Ezomyte lands', 'Hunting Grounds', 'Monster level 10, you 9', '1 waiting in this zone', 'cmp-ic']) expect(mini).toContain(t);
    expect(mini).not.toContain('cmp-lbl');
    const noop = (): void => undefined;
    const act: GlogActions = { pick: noop, reconnect: noop, disconnect: noop, newRun: noop, finish: noop, settings: noop, dismiss: noop };
    const live: GlogLive = { status: 'live', file: 'Client.txt', lastNew: 1, error: '', data: make(at(21, 'Keth', 19)), whispers: [] };
    const page = renderToStaticMarkup(createElement(GameLogView, { live, now: 2, act }));
    expect(page.indexOf('Connected, live')).toBeLessThan(page.indexOf('Campaign tracker'));
    expect(page.indexOf('Campaign tracker')).toBeLessThan(page.indexOf('Now'));
    expect(page).toContain('Campaign map: after the 1.0 data update');
  });
});
