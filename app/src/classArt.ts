// CLASS-ART: the gold figure shown in the hero card's portrait slot, one picture per playable class.
// The pictures are the app's own files in data/art/class (served from ./art/class, like ./art/rail-figure.png), 240 x 320 WebP.
// A class with no picture here (the tree also lists Marauder and Templar) gets null, and the card keeps the class's first letter.
export const CLASS_ART_NAMES = ['Witch', 'Sorceress', 'Warrior', 'Mercenary', 'Ranger', 'Huntress', 'Monk', 'Druid', 'Duelist', 'Shadow'] as const;

export const classArtUrl = (className: (typeof CLASS_ART_NAMES)[number]): string => `./art/class/${className.toLowerCase()}.webp`;

export function getClassArt(className: string | null | undefined): string | null {
  const name = CLASS_ART_NAMES.find((n) => n === className);
  return name ? classArtUrl(name) : null;
}
