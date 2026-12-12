// WN1: cleans a CHANGELOG bullet for people: a plain title, a short lead, the rest behind More detail, and the paste labels,
// test notes and file lists kept apart as technical notes.
import type { ChangelogEntry, ChangelogSection } from './changelog';

export interface Tidy { title: string; lead: string; more: string; tech: string[] }
export type GroupKey = 'new' | 'fixed' | 'better' | 'other';
export interface Group { key: GroupKey; label: string }
export interface Shown { group: Group; items: string[] }

const GROUPS: Record<string, Group> = {
  added: { key: 'new', label: "What's New" },
  fixed: { key: 'fixed', label: 'What Was Fixed' },
  changed: { key: 'better', label: 'Improvements' },
};
const ORDER: GroupKey[] = ['new', 'fixed', 'better', 'other'];
export function groupOf(heading: string): Group {
  return GROUPS[heading.trim().toLowerCase()] ?? { key: 'other', label: heading.trim() };
}

// One release's sections, merged by group, in reading order.
export function shownGroups(sections: ChangelogSection[]): Shown[] {
  const out: Shown[] = [];
  for (const s of sections) {
    if (!s.items.length) continue;
    const g = groupOf(s.heading);
    const have = out.find((x) => x.group.key === g.key && x.group.label === g.label);
    if (have) have.items.push(...s.items);
    else out.push({ group: g, items: [...s.items] });
  }
  return out.sort((a, b) => ORDER.indexOf(a.group.key) - ORDER.indexOf(b.group.key));
}

const TAG = /\s*\(([A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*)((?:, [^()]*)?)\)/g;
const DEV_ID = /^(?:[A-Z]{1,6}-?[A-Z]*\d+[a-z]?|[A-Z]+(?:-[A-Z]+)+)$/;
const TECH = /^(?:New:|Changed tests?:|No existing tests?|No tests?|Engine only|Tests?:)/;
const SENTENCE = /(?<=[A-Za-z0-9)\]%])\. (?=[A-Z])/;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function tidyItem(raw: string): Tidy {
  const tech: string[] = [];
  let text = raw.replace(TAG, (m, id: string, rest: string) => {
    if (!DEV_ID.test(id) && !/version stays/.test(rest)) return m;
    tech.push(id + rest);
    return '';
  });
  text = text.replace(/^Version \d+(?:\.\d+)+,\s*/, '').replace(/,? version \d+(?:\.\d+)+(?=:)/, '').replace(/ and the release of \d+(?:\.\d+)+/, '');
  const colon = text.indexOf(': ');
  const stop = text.search(/\. [A-Z]/);
  let title: string;
  let body: string;
  if (colon > 0 && colon <= 90 && (stop < 0 || colon < stop)) {
    title = text.slice(0, colon);
    body = text.slice(colon + 2);
  } else {
    const first = text.split(SENTENCE)[0];
    title = first.length <= 100 ? first : first.split(' ').slice(0, 9).join(' ') + '...';
    body = text.slice(first.length).replace(/^\.\s*/, '') || (first.length <= 100 ? '' : text);
  }
  const keep: string[] = [];
  for (const s of body.split(SENTENCE)) {
    if (TECH.test(s.trim())) tech.push(s.trim().replace(/\.$/, ''));
    else if (s.trim()) keep.push(s.trim());
  }
  const end = (s: string): string => (/[.!?]$/.test(s) ? s : s + '.');
  let lead = cap(keep.slice(0, 2).map(end).join(' '));
  let more = keep.slice(2).map(end).join(' ');
  if (lead.length > 420) {
    more = (lead + ' ' + more).trim();
    lead = lead.slice(0, lead.lastIndexOf(' ', 300)) + ' ...';
  }
  return { title: cap(title.replace(/\.$/, '').trim()), lead, more, tech };
}

// Search: keeps the items that contain every word of the query.
export function filterEntries(entries: ChangelogEntry[], query: string): ChangelogEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return entries;
  const out: ChangelogEntry[] = [];
  for (const e of entries) {
    const sections = e.sections
      .map((s) => ({ ...s, items: s.items.filter((i) => words.every((w) => i.toLowerCase().includes(w))) }))
      .filter((s) => s.items.length > 0);
    if (sections.length) out.push({ ...e, sections });
  }
  return out;
}

export const countOf = (e: ChangelogEntry): number => e.sections.reduce((n, s) => n + s.items.length, 0);
