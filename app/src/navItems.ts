// Sidebar sections, in the order of Jerry's mockup. `ready` marks the ones that already have a view.
export interface NavItem {
  id: string;
  label: string;
  icon: string; // short text glyph, our own
  ready: boolean;
  note: string;
}

export const NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: '\u25A6', ready: true, note: '' },
  { id: 'item', label: 'Item Analyzer', icon: '◈', ready: true, note: 'Paste an item to read its rarity, base, modifiers and tiers.' },
  { id: 'builds', label: 'Build Planner', icon: '⚔', ready: true, note: 'Your plan from the imported character, with hover notes, as a .build file for the game.' },
  { id: 'tree', label: 'Passive Tree', icon: '\u273B', ready: true, note: 'Your imported character on the passive tree: move, zoom and search.' },
  { id: 'skills', label: 'Skill & Supports', icon: '\u25C9', ready: true, note: 'Every skill and support gem in the game data, with its numbers and the supports that fit.' },
  { id: 'market', label: 'Market Intel', icon: '\u25A4', ready: true, note: 'Prices saved from poe.ninja and refreshed about once an hour.' },
  { id: 'character', label: 'Character', icon: '\u265F', ready: true, note: 'Paste a Path of Building 2 code to fill in the dashboard.' },
  { id: 'loot', label: 'Loot Tracker', icon: '✦', ready: true, note: 'Type in your drops by session and map; values from the saved prices; kept in this browser only.' },
  { id: 'glog', label: 'Game Log', icon: '\u2630', ready: true, note: 'Zone, level, XP check, run timer and deaths from the Client.txt you pick; read in this browser only.' },
  { id: 'recs', label: 'Recommendations', icon: '✧', ready: true, note: 'Defence gaps, weakest gear, gear stats and supports for any skill, and top passive nodes.' },
  { id: 'settings', label: 'Settings', icon: '⚙', ready: true, note: '' },
];

export const DEFAULT_NAV = 'dashboard';
