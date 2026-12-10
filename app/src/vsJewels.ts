// VS4: jewels on the Versus your build card (mockup shots/P11-vs-jewel-desktop.png). The game data keeps no jewel bases, so a paste
// whose Item Class is Jewels gets a plain stand-in base; the worn jewels are the ones the character import keeps in allocated sockets.
import type { ItemBase } from './gameDataLib';
import type { ParsedItem } from './itemParser';

export const JEWEL_HINT = 'Jewels sit in sockets on your passive tree: pick the jewel this one would replace, or an empty socket (offered even when you have none free). Your jewels come from the character import; if one is missing, import your character again. Not counted: radius effects of jewels on the tree, percent bonuses.';
export const isJewel = (item: ParsedItem): boolean => /^Jewels?$/i.test(item.itemClass.trim());
export const jewelBase = (item: ParsedItem): ItemBase | undefined => (isJewel(item) ? { id: 'jewel', name: item.baseType ?? 'Jewel', itemClass: 'Jewel', dropLevel: null, level: null, str: 0, dex: 0, int: 0, tags: ['jewel'] } : undefined);
export const jewelLabel = (n: number | null, name: string): string => (n === null ? 'Empty socket' : `Jewel ${n}: ${name}`);
