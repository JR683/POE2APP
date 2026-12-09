export interface ChangelogSection {
  heading: string;
  items: string[];
}

export interface ChangelogEntry {
  version: string;
  date: string;
  sections: ChangelogSection[];
}

export function parseChangelog(raw: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = [];
  let entry: ChangelogEntry | null = null;
  let section: ChangelogSection | null = null;
  for (const line of raw.split(/\r?\n/)) {
    const versionMatch = /^## \[([^\]]+)\](?:\s*-\s*(\S+))?/.exec(line);
    if (versionMatch) {
      entry = { version: versionMatch[1], date: versionMatch[2] ?? '', sections: [] };
      entries.push(entry);
      section = null;
      continue;
    }
    const headingMatch = /^### (.+)$/.exec(line);
    if (headingMatch && entry) {
      section = { heading: headingMatch[1].trim(), items: [] };
      entry.sections.push(section);
      continue;
    }
    const itemMatch = /^- (.+)$/.exec(line);
    if (itemMatch && section) {
      section.items.push(itemMatch[1].trim());
    }
  }
  return entries;
}
