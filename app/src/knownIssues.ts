// WN1: what is still wrong or not built yet, shown at the top of the What's new page. Later pastes add a row when something is
// found and delete it when it is fixed (and say so in the CHANGELOG). Plain words for a player.
export type IssueState = 'broken' | 'partial' | 'planned';
export interface KnownIssue { id: string; area: string; state: IssueState; title: string; text: string; workaround?: string; plan?: string }

export const ISSUES_UPDATED = '2026-12-12';
export const STATE_LABEL: Record<IssueState, string> = { broken: 'Still wrong', partial: 'Partly done', planned: 'Not built' };

export const KNOWN_ISSUES: KnownIssue[] = [
  {
    id: 'base-stats', area: 'Defence', state: 'planned', title: 'Class starting stats are not built in',
    text: 'The app has no table of class starting values (Life 50 and 12 more per level, Mana, Evasion), so a fresh character shows only what you import.',
  },
  {
    id: 'pob-gems', area: 'Import', state: 'partial', title: 'Path of Building codes miss brand new 1.0 gems',
    text: 'Gems Path of Building does not know yet are left out on import.',
    workaround: 'add them in Skill & Supports, My skills & supports.',
  },
];
