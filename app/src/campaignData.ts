// P13a: the PoE 2 1.0 campaign as plain data: acts, zones, story milestones and one-time permanent rewards. No screen yet (P13b).
// Sources (1.0 guides, read 2026-12-12): outputlag.com campaign page and conquestcapped.com permanent-stats page. check: true means one guide only.
export type IconId = 'town' | 'boss' | 'trial' | 'final' | 'spirit' | 'resist' | 'life' | 'mana' | 'passive' | 'charm' | 'tattoo' | 'flask' | 'lesson' | 'threshold';
export const ICONS: IconId[] = ['town', 'boss', 'trial', 'final', 'spirit', 'resist', 'life', 'mana', 'passive', 'charm', 'tattoo', 'flask', 'lesson', 'threshold'];
export type MilestoneKind = 'town' | 'boss' | 'trial' | 'final';
export type BuffKind = 'buff' | 'item-buff';
export interface ActInfo { act: number; chapter: string; town: string; lo: number; hi: number; last: string }
export interface Milestone { id: string; act: number; zone: string; kind: MilestoneKind; title: string; icon: IconId; tooltip: string }
export interface Buff { id: string; act: number; zone: string; title: string; reward: string; kind: BuffKind; icon: IconId; tooltip: string; check: boolean }
export interface ZoneRow { act: number; level: number | null; town: boolean }

export const zoneKey = (s: string): string => s.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, ' ').trim();

export const ACTS: ActInfo[] = ([
  [1, 'Ogham, Ezomyte lands', 'Clearfell Encampment', 1, 15, 'Count Geonor'],
  [2, 'Vastiri desert', 'The Ardura Caravan', 16, 31, 'Jamanra, the Abomination'],
  [3, 'Vaal jungle', 'Ziggurat Encampment', 33, 45, 'Doryani, Royal Thaumaturge'],
  [4, 'The islands', 'Kingsmarch', 46, 53, 'Tavakai, the Chieftain'],
  [5, 'Oriath', 'The Hideaway', 54, 60, 'Lumerius, the Saviour'],
  [6, 'Dreams and the Beast', 'All That Remains', 61, 64, 'The Beast'],
] as [number, string, string, number, number, string][]).map(([act, chapter, town, lo, hi, last]) => ({ act, chapter, town, lo, hi, last }));

// Per act: the town first, then zones as name~area level (no level = not in the guides).
const ZONE_TEXT: string[] = [
  'Clearfell Encampment;Clearfell~2;Mud Burrow~3;The Grelwood~4;The Red Vale~5;The Grim Tangle~6;Cemetery of the Eternals~7;Mausoleum of the Praetor~8;Tomb of the Consort~8;Hunting Grounds~10;Freythorn~11;Ogham Farmlands~12;Ogham Village~13;The Manor Ramparts~14;Ogham Manor~15',
  "The Ardura Caravan;Mawdun Quarry~17~18;Traitor's Passage;The Halani Gates;Keth~21;The Lost City~22;Buried Shrines~23;Mastodon Badlands~21;The Bone Pits~22;The Valley of the Titans~21;The Titan Grotto~22;Trial of the Sekhemas~22;Deshar~28;The Spires of Deshar~30;The Dreadnought~31",
  "Ziggurat Encampment;Sandswept Marsh~33;Jungle Ruins~34;Venom Crypts;Chimeral Wetlands~36;Jiquani's Machinarium~37;Jiquani's Sanctum~38;Temple of Chaos~38;The Azak Bog~40;The Molten Vault~41;Apex of Filth~41;Temple of Kopec~42;Utzaal~43;Aggorat~44;The Black Chambers~45",
  "Kingsmarch;Isle of Kin;Volcanic Warrens;Kedge Bay;Journey's End;Whakapanu Island;The Singing Caverns;Eye of Hinekora;Halls of the Dead;Abandoned Prison;Solitary Confinement;Shrike Island;Arastas~52;The Excavation~52;Ngakanu~53;Heart of the Tribe~53",
  'The Hideaway;Oriath Harbour~54;Slums of Theopolis~54;The Cisterns~55;Plaza of Patrons~55;The Grand Arena~56;Eternal Pantheon~56;The Hallowed Tombs~56~57~57;Blighted Crypt~58;Estate of the High Templar~58;The Undercroft~58;Den of Pleasure~59;Cradle of the Nine~59;The Procession Hall~59;Noble Terraces~60;Square of the Saviour~60',
  "All That Remains~64~61;Asala's Dream~61;Doryani's Dream~61;Tavakai's Dream~61;Oriana's Dream~63~64;Nexus of Nightmare~64",
];
export const ZONES: Record<string, ZoneRow> = {};
ZONE_TEXT.forEach((text, i) => {
  text.split(';').forEach((z, n) => {
    const [name, lv] = z.split('~');
    const key = zoneKey(name);
    if (!ZONES[key]) ZONES[key] = { act: i + 1, level: +lv > 0 ? +lv : null, town: n === 0 };
  });
});

const lvl = (zone: string): string => {
  const r = ZONES[zoneKey(zone)];
  return r && r.level ? ' (area level ' + r.level + ')' : '';
};
const slug = (p: string, act: number, s: string): string => p + act + '-' + zoneKey(s).replace(/ /g, '-');

// act, kind, zone, name, optional tooltip.
const MS: [number, MilestoneKind, string, string, string?][] = [
  [1, 'town', 'Clearfell Encampment', ''], [1, 'boss', 'Mud Burrow', 'The Devourer'], [1, 'boss', 'The Grelwood', 'The Brambleghast'], [1, 'boss', 'The Red Vale', 'The Rust King'],
  [1, 'boss', 'The Grim Tangle', 'The Rotten Druid'], [1, 'boss', 'Cemetery of the Eternals', 'Lachlann of Endless Lament'], [1, 'boss', 'Mausoleum of the Praetor', 'Draven, the Eternal Praetor'],
  [1, 'boss', 'Ogham Village', 'The Executioner'], [1, 'final', 'Ogham Manor', 'Count Geonor'],
  [2, 'town', 'The Ardura Caravan', ''], [2, 'trial', "Traitor's Passage", 'Unlock the Trial of the Sekhemas', "Kill Balbala, the Traitor for a Djinn Barya, then take it to the Trial of the Sekhemas (area level 22): your first ascension."],
  [2, 'boss', 'The Halani Gates', 'Jamanra, the Risen King'], [2, 'boss', 'The Spires of Deshar', 'Tor Gul, the Defiler'], [2, 'final', 'The Dreadnought', 'Jamanra, the Abomination'],
  [3, 'town', 'Ziggurat Encampment', ''], [3, 'boss', 'Chimeral Wetlands', 'Xyclucian, the Chimera'], [3, 'boss', "Jiquani's Sanctum", 'Zicoatl, Warden of the Core'],
  [3, 'trial', 'Temple of Chaos', 'Unlock the Trial of Chaos', 'The Act 3 quest The Trials of Chaos gives a Chimeral Inscribed Ultimatum (level 38, four trials). Take it to the Temple of Chaos for an ascension.'],
  [3, 'boss', 'The Molten Vault', 'Mektul, the Forgemaster'], [3, 'boss', 'Apex of Filth', 'The Queen of Filth'], [3, 'boss', 'Temple of Kopec', 'Ketzuli, High Priest of the Sun'],
  [3, 'boss', 'Utzaal', 'Viper Napuatzi'], [3, 'final', 'The Black Chambers', 'Doryani, Royal Thaumaturge'],
  [4, 'town', 'Kingsmarch', ''], [4, 'boss', 'Isle of Kin', 'The Blind Beast'], [4, 'boss', 'Volcanic Warrens', 'Krutog, Lord of Kin'], [4, 'boss', 'Kedge Bay', 'Captain Hartlin'],
  [4, 'boss', 'The Singing Caverns', 'Diamora, the Song of Death'], [4, 'boss', 'Solitary Confinement', 'The Prisoner'], [4, 'boss', 'Shrike Island', 'Scourge of the Skies'],
  [4, 'boss', 'Arastas', 'Torvian, Hand of the Saviour'], [4, 'boss', 'The Excavation', 'Benedictus, First Herald of Utopia'], [4, 'final', 'Heart of the Tribe', 'Tavakai, the Chieftain'],
  [5, 'town', 'The Hideaway', ''], [5, 'boss', 'Oriath Harbour', 'Odyg, the Watch Sergeant'], [5, 'boss', 'Slums of Theopolis', 'Ursea, Matron of the Slumborn'], [5, 'boss', 'The Cisterns', 'The Vermin Lord'],
  [5, 'boss', 'Plaza of Patrons', 'The Profane Colossus'], [5, 'boss', 'The Grand Arena', 'Thrax, Cyclops of Trarthus'], [5, 'boss', 'Eternal Pantheon', 'Phanos, Last Disciple of Auria'],
  [5, 'boss', 'The Hallowed Tombs', 'Caelus, Blighted Knight'], [5, 'boss', 'Estate of the High Templar', 'Siro, the Tortured Beast'], [5, 'boss', 'The Undercroft', 'Black Strider'],
  [5, 'boss', 'Cradle of the Nine', 'Paulius, Protector of the Nine'], [5, 'boss', 'The Procession Hall', 'Nero, Pontifex of Utopia'], [5, 'boss', 'Noble Terraces', 'Magnus, Gavel of the Saviour'],
  [5, 'final', 'Square of the Saviour', 'Lumerius, the Saviour'],
  [6, 'town', 'All That Remains', ''], [6, 'boss', "Asala's Dream", 'Asala, the Divine Sekhema'], [6, 'boss', "Doryani's Dream", 'Doryani, the Prodigium'], [6, 'boss', "Tavakai's Dream", 'Tavakai, the Ngakuramakoi'],
  [6, 'boss', "Oriana's Dream", 'Oriana, the Fractured'], [6, 'final', 'Nexus of Nightmare', 'The Beast'],
];
export const MILESTONES: Milestone[] = MS.map(([act, kind, zone, name, tip]) => {
  const town = kind === 'town';
  const title = town ? 'Reach ' + zone : kind === 'trial' ? name : 'Defeat ' + name;
  const tooltip = tip ?? (town ? 'Reach ' + zone + ', the Act ' + act + ' town. Entering it ticks this by itself.'
    : kind === 'final' ? 'Last boss of Act ' + act + ', in ' + zone + lvl(zone) + '. Beating it finishes the act.' : 'Story boss in ' + zone + lvl(zone) + '. Tick it off after the kill.');
  return { id: slug('m', act, town ? zone : name), act, zone, kind, title, icon: kind, tooltip };
});

// act, kind (b buff, i item-buff: from using an item), icon, zone, title, reward, how, check.
const TAT = 'Pass the Test of Strength and take the tattoo. You can change the choice on the Passive Skill screen.';
const BF: [number, 'b' | 'i', IconId, string, string, string, string, boolean?][] = [
  [1, 'i', 'resist', 'Clearfell', 'Beira of the Rotten Pack', '+10% Cold Resistance', 'Kill Beira of the Rotten Pack, then use the Head of the Winter Wolf.'],
  [1, 'b', 'passive', 'Hunting Grounds', 'The Crowbell', '+2 weapon set passive points', 'Kill The Crowbell in the pit arena.'],
  [1, 'i', 'spirit', 'Freythorn', 'The King in the Mists', '+30 Spirit', 'Light the Ritual Altars, kill The King in the Mists, then use the Gembloom Skull. Easy to skip by accident.'],
  [1, 'b', 'passive', 'Ogham Farmlands', "Una's Lute", '+2 weapon set passive points', "Find Una's Lute in a village hut and bring it to Una."],
  [1, 'i', 'life', 'Ogham Manor', 'Candlemass', '+20 maximum Life', "Read the Psalm of Madness, kill Candlemass, the Living Rite, then use Candlemass' Essence."],
  [2, 'b', 'passive', 'Keth', 'Kabala, Constrictor Queen', '+2 weapon set passive points', 'Kill Kabala, Constrictor Queen in her underground pit.'],
  [2, 'b', 'passive', 'Deshar', 'The Final Letter', '+2 weapon set passive points', 'Take the Final Letter from the corpse of Fallen Dekhara and deliver it to Shambrin.'],
  [2, 'b', 'resist', 'The Spires of Deshar', 'Sisters of Garukhan', '+10% Lightning Resistance', 'Pray at the Sisters of Garukhan shrine.'],
  [2, 'b', 'charm', 'The Valley of the Titans', 'Relic Altar', '+1 Charm Slot and 30% increased Charm Charges Gained or Charm Effect Duration', 'Place the Sun Clan Relic and the Kabala Clan Relic on the Relic Altar. You can swap the bonus at the altar.'],
  [3, 'b', 'passive', 'Jungle Ruins', 'Mighty Silverfist', '+2 weapon set passive points', 'Kill Mighty Silverfist.'],
  [3, 'i', 'threshold', 'Venom Crypts', 'Venom Draught', 'One of: 25% increased Stun Threshold, 30% increased Elemental Ailment Threshold, 25% increased Mana Regeneration Rate', 'Bring the Corpse-snake Venom to Servi and pick one. Guides disagree on whether you can change it later: check before you choose.'],
  [3, 'i', 'spirit', 'The Azak Bog', 'Ignagduk, the Bog Witch', '+30 Spirit', 'Kill Ignagduk, the Bog Witch, then use the Gemrot Skull.'],
  [3, 'i', 'resist', "Jiquani's Machinarium", 'Blackjaw, the Remnant', '+10% Fire Resistance', "Open Blackjaw's room with a Small Soul Core, kill him, then use the Flame Core."],
  [3, 'b', 'passive', 'Aggorat', 'Sacrificial Heart', '+2 weapon set passive points', 'In the past, take a Sacrificial Heart from the Vaal enemies and place it on the Blood Sacrifice altar.'],
  [4, 'b', 'passive', "Journey's End", 'Omniphobia, Fear Manifest', '+2 weapon set passive points', 'Kill Omniphobia, Fear Manifest and talk to Tujen.'],
  [4, 'b', 'passive', 'Halls of the Dead', 'Yama the White', '+2 weapon set passive points', 'Kill Yama the White, enter the Trial of the Ancestors, hand his Silver Coin to Navali and meet Hinekora.'],
  [4, 'b', 'mana', 'Eye of Hinekora', 'Silent Hall', '+5% maximum Mana', 'Find the Silent Hall near the end of the zone.'],
  [4, 'i', 'tattoo', 'Halls of the Dead', "Tawhoa's Test", '+5 Dexterity or +5% Lightning Resistance', TAT],
  [4, 'i', 'tattoo', 'Halls of the Dead', "Tasalio's Test", '+5 Intelligence or +5% Cold Resistance', TAT],
  [4, 'i', 'tattoo', 'Halls of the Dead', "Ngamahu's Test", '+5 Strength or +5% Fire Resistance', TAT],
  [4, 'b', 'flask', 'Abandoned Prison', 'Goddess of Justice', '30% increased Life or Mana Recovery from Flasks', 'Visit the Goddess of Justice in the Chapel. You can swap the choice at her statue.'],
  [4, 'i', 'lesson', 'Whakapanu Island', 'Shark Fin', "Kaom's Lesson or Rakiata's Lesson", "Kill the Great White One and bring the Shark Fin to Kaimana. Kaom's Lesson adds Armour, Evasion and Energy Shield; Rakiata's adds elemental Armour, Deflection and faster ES recharge."],
  [5, 'i', 'life', '', 'Restoring the Supply', '+5% increased maximum Life', 'Finish the quest Restoring the Supply (Elwynian and the Well) and use the Mysterious Vial.', true],
  [5, 'i', 'passive', '', 'Dear Veronica', '+2 weapon set passive points', 'Summon Cedrus in the quest Dear Veronica and use the Book of Specialisation.', true],
  [5, 'i', 'spirit', 'Blighted Crypt', 'The Blighted', '+40 Spirit', 'Optional quest in the Blighted Crypt (area level 58): use the Gemcrust Skull. It moved here from an old Interlude.', true],
  [5, 'i', 'passive', 'Den of Pleasure', 'Pleasure and Pain', '+2 weapon set passive points', 'Optional quest: kill Armando, the Showman in the Den of Pleasure and use the Book of Specialisation.', true],
  [6, 'i', 'passive', "Oriana's Dream", 'Oriana, the Fractured', '+2 weapon set passive points', 'Kill Oriana, the Fractured and use the Book of Specialisation.', true],
  [6, 'i', 'passive', 'Nexus of Nightmare', 'The Beast', '+2 weapon set passive points', 'The Book of Specialisation should drop when you kill The Beast: check your bag.', true],
];
export const BUFFS: Buff[] = BF.map(([act, k, icon, zone, title, reward, how, check]) => ({
  id: slug('b', act, title), act, zone, title, reward, kind: k === 'i' ? 'item-buff' : 'buff', icon, check: check === true,
  tooltip: how + ' Permanent: ' + reward + '.' + (check ? ' One guide only: check your Passive Skill screen, which lists every campaign bonus.' : ''),
}));
