// O8c: the Gem checks block drawn under Where the damage comes from, the wiring and the styles.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import css from '../styles.css?raw';
import offenceSrc from '../OffenceView.tsx?raw';
import sourcesSrc from './SourcesCard.tsx?raw';
import gcSrc from './GemChecksCard.tsx?raw';
import GemChecks from './GemChecksCard';
import { ledgerIds } from './gemChecks';
import type { GemSet } from './gemLoader';
import type { Offence } from './skills';
import { OFFENCE, POOL, SET, SKILL_DATA, WS } from './other.fixture';

const ids = ledgerIds(OFFENCE, SET, 'Forge Hammer');
const PRINTS: Record<string, string> = Object.fromEntries(ids.map((id) => [id, `fp-${id}`]));
const SETP = { ...SET, gems: { ...SET.gems!, prints: PRINTS } } as GemSet;
const SUPS = [{ ...OFFENCE.groups[0], supports: ['Brutality', 'Stun II'] }, ...OFFENCE.groups.slice(1)];
const O2 = { ...OFFENCE, groups: SUPS } as Offence;

describe('O8c: the Gem checks block', () => {
  it('draws the block; Export shows only when this device has checks', () => {
    const p = {
      offence: O2,
      set: SETP,
      pool: POOL,
      ws: WS,
      cls: 'One Hand Mace',
      skills: SKILL_DATA,
      level: 80,
    };
    const html = renderToStaticMarkup(createElement(GemChecks, p));
    expect(html).toContain('Gem checks');
    expect(html).toContain('data 0.5.5.10');
    expect(html).toContain('<b>Blasphemy, Vulnerability</b><small>curse aura and curse</small>');
    expect(html).toContain('? Not counted');
    expect(html).toContain('Nothing to export yet');
    expect(html).not.toContain('Export checks (numbers only)');
    expect(gcSrc).toContain('Export checks (numbers only)');
  });
  it('sits under Where the damage comes from, and is plain JSX with its styles', () => {
    expect(offenceSrc).toContain('<GemChecks offence={character.offence}');
    expect(sourcesSrc).toContain('{children}');
    for (const c of ['.def .o8-tiles {', '.def .o8-btn {', '.def .o8-saved {']) expect(css).toContain(c);
    expect(gcSrc.split('\n').some((l) => l.trimEnd().endsWith('=>'))).toBe(false);
    expect(gcSrc.split('\n').filter((l) => /^\s*\/\//.test(l) && l.includes('<')).length).toBe(0);
  });
});
