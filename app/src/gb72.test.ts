// GB72: the Path of Building (PoE2) MIT notice, the README credit and the pob-gems wording. The gem data itself is read live from Path of Building's dev branch
// (checked 2026-12-12 at commit 868135a: the saved gems, skills, minions and tables were identical to what the site already served), so no data file is added here.
import { describe, expect, it } from 'vitest';
import notices from '../../THIRD-PARTY-NOTICES.md?raw';
import readme from '../../README.md?raw';
import { SUPPORT_FILES, gemFileUrl, gemsFileUrl } from './gemDataLib';
import { KNOWN_ISSUES } from './knownIssues';
import { minionSkillsUrl, minionsFileUrl, miscFileUrl } from './minionDataLib';
import { SKILL_FILES, skillFileUrl } from './skillDataLib';

const REPO = 'PathOfBuildingCommunity/PathOfBuilding-PoE2';
const urls = [gemsFileUrl(), ...SUPPORT_FILES.map(gemFileUrl), ...SKILL_FILES.map(skillFileUrl), minionsFileUrl(), minionSkillsUrl(), miscFileUrl()];

describe('GB72 Path of Building notice', () => {
  it('keeps the MIT copyright and permission text', () => {
    expect(notices).toContain('Copyright (c) 2016 David Gowor');
    expect(notices).toContain('MIT License');
    expect(notices).toContain('Permission is hereby granted, free of charge');
    expect(notices).toContain('The above copyright notice and this permission notice shall be included in all');
    expect(notices).toContain('THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND');
    expect(notices).toContain('https://github.com/' + REPO);
  });
  it('names every file the app reads from Path of Building', () => {
    expect(urls.length).toBe(11);
    for (const u of urls) {
      expect(u).toContain(REPO + '/dev/src/Data/');
      const file = u.split('/dev/')[1];
      const base = file.split('/').pop() as string;
      expect(notices).toContain(file.startsWith('src/Data/Skills/') ? base.replace('.lua', '') : file);
    }
  });
  it('is linked from the README credits', () => {
    expect(readme).toContain('THIRD-PARTY-NOTICES.md');
    expect(readme).toContain('PathOfBuilding-PoE2');
    expect(readme).toContain('MIT License');
  });
});

describe('GB72 pob-gems known issue', () => {
  const k = KNOWN_ISSUES.find((x) => x.id === 'pob-gems')!;
  it('says the desktop release predates the 1.0 gem export and the app lists the gems', () => {
    expect(k.state).toBe('partial');
    expect(k.text).toContain('0.25.0');
    expect(k.text).toContain('before its 1.0 gem export');
    expect(k.text).toContain('already lists every gem');
    expect(k.text).toContain('the Character and Offence pages now say so');
  });
  it('keeps the workaround and does not claim the code can be fixed', () => {
    expect(k.workaround).toContain('My skills & supports');
    expect(k.workaround).toContain('the Character page has a button for it');
    expect(k.text).toContain('The app cannot get them back from a code');
  });
});
