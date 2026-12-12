// WN1: what is still wrong or not built yet, shown at the top of the What's new page. Later pastes add a row when something is
// found and delete it when it is fixed (and say so in the CHANGELOG). Plain words for a player.
export type IssueState = 'broken' | 'partial' | 'planned';
export interface KnownIssue { id: string; area: string; state: IssueState; title: string; text: string; workaround?: string; plan?: string }

export const ISSUES_UPDATED = '2026-12-12';
export const STATE_LABEL: Record<IssueState, string> = { broken: 'Still wrong', partial: 'Partly done', planned: 'Not built' };

export const KNOWN_ISSUES: KnownIssue[] = [
  {
    id: 'hit-low', area: 'Offence', state: 'broken', title: 'Hit damage reads about 1.5 times low on a new 1.0 Duelist',
    text: 'On a level 14 Duelist the damage of every type is about one and a half times lower than the live game, so DPS reads low. Attack speed with two one-handed weapons now matches.',
    plan: 'Next: find the missing increased damage (O8d).',
  },
  {
    id: 'charged-slash', area: 'Offence', state: 'partial', title: 'Charged Slash does not turn physical into lightning',
    text: 'The skill converts 75% of its physical damage to lightning. The app still counts it as physical, so lightning bonuses are missed.',
    plan: 'Next: O8d.',
  },
  {
    id: 'dual-time', area: 'Offence', state: 'partial', title: 'Dual wielding: the attack time line and Sand Scour',
    text: 'The speed is right, but the written sum still shows the one-weapon formula. Sand Scour with two weapons is not checked yet.',
  },
  {
    id: 'stun-tree', area: 'Defence', state: 'partial', title: 'Stun and ailment thresholds ignore the passive tree and jewels',
    text: 'They count your Life and worn gear. Passive tree and jewel bonuses are not read yet.',
    plan: 'Next: D8.',
  },
  {
    id: 'def-rank', area: 'Defence', state: 'planned', title: 'No full defence ranking yet',
    text: 'Recommendations lists your defence gaps and weakest gear; a full ranking is not built.',
    plan: 'Next: D7.',
  },
  {
    id: 'pob-gems', area: 'Import', state: 'partial', title: 'Path of Building codes miss brand new 1.0 gems',
    text: 'Gems Path of Building does not know yet are left out on import.',
    workaround: 'add them in Skill & Supports, My skills & supports.',
  },
];
