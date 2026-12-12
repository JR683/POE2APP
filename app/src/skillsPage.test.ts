// SK2: the Skill & Supports tab holds the gem browser and the in-app skill picker; the Build Planner no longer shows the browser.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import BuildPlanner from './BuildPlanner';
import SkillsPage from './SkillsPage';
import { NAV } from './navItems';
import shell from './AppShell.tsx?raw';

describe('SK2 Skill & Supports tab', () => {
  it('shows the gem browser and My skills & supports', () => {
    const h = renderToStaticMarkup(createElement(SkillsPage, { character: null }));
    for (const t of ['Skill &amp; Supports', 'My skills &amp; supports', 'Import a character first.']) expect(h).toContain(t);
    const c = renderToStaticMarkup(createElement(SkillsPage, { character: { className: 'Duelist', ascendancy: '', level: 14 } as never }));
    expect(c).toContain('saved in this browser for your Duelist');
  });
  it('is wired to the sidebar tab, and the Build Planner is only the plan', () => {
    expect(NAV.find((n) => n.id === 'skills')).toMatchObject({ ready: true });
    expect(shell).toContain("import('./SkillsPage')");
    expect(shell).toContain("active === 'skills'");
    const b = renderToStaticMarkup(createElement(BuildPlanner, { character: null }));
    expect(b).toContain('Build Planner');
    expect(b).not.toContain('Find a gem');
  });
});
