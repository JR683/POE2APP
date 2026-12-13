// WN1: what is still wrong or not built yet, shown at the top of the What's new page. Later pastes add a row when something is
// found and delete it when it is fixed (and say so in the CHANGELOG). Plain words for a player.
export type IssueState = 'broken' | 'partial' | 'planned';
export interface KnownIssue { id: string; area: string; state: IssueState; title: string; text: string; workaround?: string; plan?: string }

export const ISSUES_UPDATED = '2026-12-12';
export const STATE_LABEL: Record<IssueState, string> = { broken: 'Still wrong', partial: 'Partly done', planned: 'Not built' };

export const KNOWN_ISSUES: KnownIssue[] = [
  {
    id: 'pob-gems', area: 'Import', state: 'partial', title: 'Path of Building codes miss brand new 1.0 gems',
    text: 'Gems Path of Building does not know yet are left out of its code, so they are missing after import. Path of Building desktop 0.25.0 came out before its 1.0 gem export, so codes from it miss the new 1.0 gems. The app cannot get them back from a code, but it already lists every gem from the newer Path of Building data, and the Character and Offence pages now say so when a build has no skills or 0 DPS, and point to My skills & supports.',
    workaround: 'open Skill & Supports, My skills & supports, and pick the skill and its supports (the Character page has a button for it). Every 1.0 skill gem Path of Building lists is in that picker.',
  },
];
