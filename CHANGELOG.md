# Changelog

All notable changes to POE2APP are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

Rules: every paste that changes the app adds a line under Unreleased. Cutting a release moves those lines under a new version heading (skill: release-cut). Never edit released entries.

## [Unreleased]

## [0.23.13] - 2026-12-14

### Changed
- Weakest Gear Slots covers every slot (H7, version stays 0.23.12): the Recommendations page now also judges the main weapons (an off-hand by its damage or defence lines), normal flasks and charms, and jewels with fewer than two lines, each with its own advice, and it never judges a unique like a rare; the uniques it skips are named in one line. New: h7gear.test.ts.

## [0.23.12] - 2026-12-14

### Changed
- Deploy checks (M2, version stays 0.23.11): the GitHub deploy workflow no longer hides a failed game data, gem check or tree art step behind continue-on-error; a failed fetch falls back to the last published copy with a warning on the run (game data stops the job when there is no copy), and the full test suite now runs on every deploy, the hourly one too, so a failing run never replaces the live site. New: m2deploy.test.ts.

## [0.23.11] - 2026-12-14

### Changed
- Passive tree defence lines on the Defence tab (H6-1, version stays 0.23.10): Armour also applies to, damage taken as and Recoup as Life lines on your allocated passive tree and ascendancy nodes are now read with the item lines, so the max hits match Path of Building more closely; lines the app does not take (with a condition, Recoup as Mana or Energy Shield, Guard, Nightguard) are named as not counted. New: h6tree.test.ts.
- Node Advisor scores defence (H6-2, version stays 0.23.10): the Armour applies to and damage taken as lines on each path are worked out with the Defence tab maths and shown as the biggest max hit change in a new Max hit column, in the reason and in the .build note, with a Max hit sort button. New: h6advisor.test.ts.

## [0.23.10] - 2026-12-14

### Changed
- Weapons on the Gear notes card (H9, version stays 0.23.9): the Weapon set 1 and Weapon set 2 rows now show the weapons of your import (main hand and off hand) with their first two lines, instead of a bare no item skill when no weapon grants a skill, and the same text goes into the .build file's Weapon1 and Weapon2 notes. A build saved before this release has none of them: the card shows a button, Add my weapons to the notes, which adds them and keeps your own notes. New: h9weapons.test.ts.

## [0.23.9] - 2026-12-14

### Changed
- Added attack time (AT1, version stays 0.23.8): the attack rate of a weapon skill now counts the Added Attack Time that Path of Building 0.26.0 gives 33 attack skills, read from the game data. 10 skills had none (Boneshatter, Earthquake, Whirling Blades, Righteous Descent and 6 more), so their attacks a second were too high; Shattering Spite is 0.5 s (was 0.45) and Rolling Slam 1 s (was not worked out). The skill's own attack speed divides the added time, as in Path of Building. New: offence/at1time.test.ts.

## [0.23.8] - 2026-12-14

### Changed
- Attack hit chance (H4, version stays 0.23.7): attack damage a second now counts the attacks that miss. The app works out your Accuracy from your level, Dexterity and the Accuracy lines on the passive tree and gear, and your chance to hit the picked enemy's Evasion with Path of Building's formula. The attack card has a Hit chance row, the damage a second and its maths include it, and the Path of Building check compares the two hit chances. Builds saved before this release have no Dexterity, so import the build again to see it; until then every hit lands, as before. Distance is not counted: the enemy is taken as within 2 metres, as Path of Building does by default. New: offence/h4hit.test.ts.

## [0.23.7] - 2026-12-14

### Changed
- Evade and block by hit type (H5, version stays 0.23.6): the Defence tab now reads Path of Building's evade chance for melee, projectile, spell and spell projectile hits, and its spell block chance. The Evade, Deflect, Block card has a new By hit type list with the evade, block and expected damage of the example hit for each type, as Path of Building works them out against its own default enemy, and spell hits use spell block. The Defence ranking lists them under Also counted when the hit types differ. A saved build without these numbers shows the card as before, and nothing is assumed for it. New: defence/h5hits.test.ts.

## [0.23.6] - 2026-12-14

### Changed
- Crit supports on the attack card (H2-1, version stays 0.23.5): support gems that change critical hits now count on the weapon attack card instead of being listed as not counted. Pinpoint Critical gives more crit chance and less crit bonus, Supercritical adds crit bonus for less crit chance, and Overextend gives more crit bonus, so the Critical hits row, the average hit and the DPS include them. The Critical hits row says crit supports counted, and its maths line shows the support multiplier on the chance. The Support gems card names what each crit support does, but it still shows the gems alone, before critical hits. New: offence/h21crit.test.ts.
- Critical hits for spells (H2-2, version stays 0.23.5): spells now get critical hits in the app's own maths, from the spell's own base crit chance in the gem data and the base crit bonus for the patch. Increased Critical Hit Chance for Spells, increased Critical Spell Damage Bonus and +% to Critical Damage Bonus lines on the tree and gear count, so do crit supports, and a support that says the skill cannot crit turns them off. The top card for a skill Path of Building did not work out shows the crit chance in its DPS tile and a Crit line in its maths, Where the damage comes from adds crits to the spell's hit, and Top Passive Nodes scores spell crit nodes. Readied, projectile distance, Invocation and Archon crit bonus lines are ticks, and crit lines about ailments, Armour Break, Arcane Surge or enemy crits against you are set aside. 59 more passive tree lines are read (18 counted, 11 as ticks, 30 set aside), which leaves 216 not counted yet. Changed tests: modLinesLib and modPool (the spell crit lines are counted now). New: h22crit.test.ts.

## [0.23.5] - 2026-12-14

### Changed
- Tree and gear penetration and damage gained as extra (H1-1, version stays 0.23.4): the Offence maths now counts passive tree and gear lines that make your damage penetrate enemy resistances, and lines that gain a share of your damage as extra fire, cold, lightning, chaos or physical damage. They are worked out the same way as the support gems that do this. Penetration covers fire, cold, lightning, all elements, attack or spell elemental and weapon chaos lines. Lines with a condition, such as while Shapeshifted, are ticks you can turn on, and the gain as a random element is still not counted. The attack card's Passive tree and gear row shows the gains and the penetration. 121 of the 481 passive tree lines that were not counted are now in the maths. New: h1lines.test.ts.
- Gem levels, added spell damage and skill type lines (H1-2, version stays 0.23.4): +1 to Level of all Skills lines on gear and the tree now raise your main skill's gem level in the maths, and so do the Spell, Attack, Melee, Cold, Fire, Lightning, Chaos, Physical spell and Projectile versions. Flat added damage to spells now joins the spell's own hit. Passive tree lines for Herald, Triggered, Channelling, Fissure, Fragment, Grenade, Hazard, Trap, Parry and Ballista skills count only for skills of that type, and Invocated spell, Empowered Attack and Opening Blow lines are ticks. The attack card shows the extra gem levels. 85 more passive tree lines are read (58 counted, 27 as ticks), which leaves 275 not counted yet. Changed tests: modLinesLib, modPool, offenceSources and nodeAdvisor (the Herald and gem level lines are counted now). New: h12lines.test.ts.

## [0.23.4] - 2026-12-12

### Changed
- Path of Building notice and pob-gems wording (GB72, version stays 0.23.3): the app reads its skill gems, support gems, skills, minions and game tables from Path of Building (PoE2) dev branch every hour, and a check at commit 868135a (data patch 1.0.0.2.8) found the saved data identical to it, so no gem, support, ascendancy skill, class or passive tree data was missing (586 skill gems, 658 support gems and 804 skills are already in the picker). This adds THIRD-PARTY-NOTICES.md with the Path of Building MIT copyright and permission text and the files used, links it from the README credits, and rewrites the pob-gems known issue: Path of Building desktop 0.25.0 came out before its 1.0 gem export, the app already lists every gem. New: THIRD-PARTY-NOTICES.md, gb72.test.ts.
- 1.0 damage supports (SUP10, version stays 0.23.3): more 1.0 support gems are now worked out in the Offence support maths, checked against the Path of Building (PoE2) dev data. Calculated Traps, Concentrated Area, Deadly Herald, Decay and Delayed Reaction get their plain more damage, and Streamlined Rounds, Upheaval, Seismic Upheaval and Kaom's Madness get their less damage. Multishot and the Upheaval supports now slow the skill as they should, and Urgent Totems III speeds up the totem skill. Fire, Cold, Lightning and Chaos Attunement and Extraction add a share of the base hit as another damage type, and Chain I, II and III deal less damage on the hits after chaining. Supports that only change totems, ice crystals, energy, flask charges, knockback, movement or curse delay are listed as having no damage effect. Conditional bonuses, crit supports and the physical gain of Brutality stay uncounted. Counted supports went from 27 to 39 and supports with no damage effect from 13 to 30. New: sup10.test.ts.

## [0.23.3] - 2026-12-12

### Changed
- Hint for gems Path of Building left out (KI3, version stays 0.23.2): Path of Building does not know brand new 1.0 gems, so they are missing from its code and the app cannot get them back. The Character page now says so under your build, in a warning when Path of Building exported no skills or 0 DPS and as a quiet question otherwise, with an Open My skills & supports button that jumps to Skill & Supports. The Offence page shows the same hint above its skill picker. Nothing shows once you have picked a skill in the app. The pob-gems known issue now describes this. New: offence/gemHint.ts, GemHint.tsx, ki3.test.ts.
- Class starting stats (KI2, version stays 0.23.2): the Defence tab has a new Class starting stats card with what your class gives at your level before gear and the passive tree: starting Strength, Dexterity and Intelligence, and Life (12 a level plus 16, plus 2 a point of Strength), Mana (4 a level plus 30, plus 2 a point of Intelligence) and Evasion 7. The values come from Path of Building (PoE2) at a named commit for all ten 1.0 classes and match the live level 1 Duelist (Life 50, Mana 48, Evasion 7). The Class starting stats known issue is removed. New: defence/classBase.ts, ClassStartCard.tsx, data/patch/class-base.json, ki2.test.ts.

## [0.23.2] - 2026-12-12

### Changed
- Recommendations, Weakest Gear Slots headings (REC3b, version stays 0.23.1): each weak slot now reads like Helmet: Brimmed Helm of the Lizard. The slot has a colon and is bold bright gold and underlined, and the item name after it is slightly darker gold and underlined, so the whole heading stands out on the card and you can tell the slot from the item at once.
- Offence top card for a skill picked in the app (KI1, version stays 0.23.1): a main skill you pick under My skills & supports (for 1.0 gems Path of Building does not know yet) is now worked out with the full maths, counting the passive tree, gear lines and the off hand like the damage cards below, instead of skill and weapon only. That was why hit damage read about 1.5 times low on a new 1.0 Duelist (the tree's increased Attack Damage was left out), so the issue is removed from the Still Broken list. New: offence/ki1.test.ts.

## [0.23.1] - 2026-12-12

### Changed
- Offence top card when Path of Building exports 0 DPS (O9, version stays 0.23.0): the Main skill card now shows the app's own Hit, Rate and DPS for the skill the damage cards below already use, with a POE2APP estimate badge and a note that names the skill and what is and is not counted, instead of the Path of Building did not work out DPS box. If the app cannot work the skill out either, the card still says so and adds why. When Path of Building exports DPS the card is unchanged. New: offence/summary9.ts, offence/summary9.test.ts.

## [0.23.0] - 2026-12-12

### Added
- Stun and Ailment Threshold from the passive tree and jewels (D8, version stays 0.22.2): the Ailment and Stun Defence card and the Defence ranking now count your Life, worn gear, socketed jewels and the passive tree: flat and increased Stun, Ailment and Elemental Ailment Threshold lines, and the Add a percent of maximum Energy Shield lines of the 1.0 tree. Lines that need a condition (while Channelling, on Full Life) or scale with Strength or Dexterity are not counted. A Passive tree lines used list shows what was read. The Stun and ailment thresholds item is gone from What's Still Broken. New: defence/treeThreshold.ts, defence/stunTree8.test.ts.
- Defence ranking (D7, version stays 0.22.2): a Defence ranking card on the Defence tab, above the other cards. It lists your five max hits weakest first (each with its percent of your best and the resistance or Armour behind it), a Fix first line for the weakest type, the layers against the example hit ranked by how much they stop (Armour, Resistance, Evade, Deflect, Block), the Life, Energy Shield and Ward split, and your recovery and Stun and Ailment Thresholds. It only re-orders numbers the Defence tab already works out; no new formulas. The No full defence ranking yet item is gone from What's Still Broken. New: defence/rank.ts, DefenceRank.tsx, defence/rank7.test.ts.

### Changed
- Recommendations layout (REC3, version stays 0.22.2): a jump bar at the top (Defence Gaps, Weakest Gear, Gear Stats, Supports, Passives) scrolls to each section. Defence Gaps and Weakest Gear Slots sit side by side, Gear Stats to Look For runs the full width with slot pills (All slots, or one slot; your weakest slots have an amber dot) and shows the slots in two columns, and Compatible Supports and Top Passive Nodes sit side by side, so there is no empty half screen. Section titles, slot titles and the How to close the gap and How to upgrade headers are bold and gold. New: recLayoutLib.ts, recLayout.test.ts.

## [0.22.2] - 2026-12-12

### Fixed
- Damage conversion and dual wielding text (O8d, version stays 0.22.1): an attack skill that turns physical damage into another type (Charged Slash, 75% to lightning) now moves that damage out of physical, scales it with the increased and more damage of both types, and shows it under the new type in the damage breakdown. With two weapons the attack time line now writes both hands and the 1.30 dual wielding bonus, and Sand Scour's 35% less damage while dual wielding is tested. The Duelist tree check and the issue list are updated (Charged Slash and the time line are no longer listed). New: convert.ts, convert8.test.ts.

### Changed
- What's new page (WN1, version stays 0.22.1): easier to read and move around in. Each release has titled sections (What's New, What Was Fixed, Improvements) with a plain title and short description for every change; paste labels and test notes show only when you tick Show technical notes. A What's Still Broken card at the top lists known problems (from knownIssues.ts). A bar at the top has jump links, version buttons and a search box. New: whatsNewLib.ts, knownIssues.ts, WhatsNewParts.tsx, whatsNewLib.test.ts.

## [0.22.1] - 2026-12-12

### Fixed
- Dual wielding and skill attack speed (O8c, version stays 0.22.0): checked against the live 1.0 game on a level 14 Duelist. With a weapon in each hand a weapon attack now alternates the two hands: the hit is the average of the main hand and off hand hits, the rate is 2 / (1 / main + 1 / off) times 130% (dual wielding), and the skill's own less damage while dual wielding (Sand Scour 35%, Charged Slash 30%) comes from the gem data. A skill's own more attack speed is read from the gem data when the skill data has none (Charged Slash 15%, Earthrend 10%). Passive tree and gear lines that say while Dual Wielding are now counted or left out from the off hand instead of waiting for a tick. New: dualWield.ts, dual8.test.ts.

## [0.22.0] - 2026-12-12

### Added
- Skill & Supports tab (SK2, version stays 0.21.56): the gem browser (Find a gem, the Skills or Supports list, Pick a gem, Supports that fit with its compare card and Save to Build Planner) moved from the bottom of the Build Planner into the Skill & Supports sidebar tab, which is now ready. The tab opens with a My skills & supports card, the in-app picker from SK1b, so picks made there show on Offence and Recommendations too. The Build Planner now shows only the plan for import and export. Changed test: gemBrowser.test.ts now checks the browser is no longer in the Build Planner. New: SkillsPage.tsx, skillsPage.test.ts.
- In-app skill picker (SK1b, version stays 0.21.56): a Pick my skills and supports panel under Skills in this build on Offence and behind a toggle on Recommendations. Search the app 1.0 gem data for a skill gem (like Charged Slash), set its level, mark the main skill, link up to 5 supports (fitting ones first), remove one or clear all; picks are saved in this browser per class and merged onto the import for every tab at once. A picked main skill drops the Path of Building DPS numbers (they were for its own main skill) and, when it is a weapon attack, Offence works it out from the skill and your weapon. New: ManualSkillPicker.tsx, manualSkillPicker.test.ts.
- In-app skill picks, engine (SK1a, version stays 0.21.56): skills and supports you pick in the app (for 1.0 gems Path of Building does not know yet, like Charged Slash) are saved per class and ascendancy in this browser and merged onto the imported build, your main pick first and the imported groups kept; skill choices come from the app gem data and fitting supports are listed first, at most 5 per skill. Engine only; the picker and the Offence and Recommendations hookup come in SK1b. New: manualSkills.ts, manualSkills.test.ts.
- Recommendations advice on screen (REC2b, version stays 0.21.56): a context banner (level, story stage from the Game Log zone or level, equipped weapon, imported skill gems with their supports, or a note when none were imported); Defence Gaps and Weakest Gear Slots show a fuller why plus how to close the gap or upgrade for your stage, with an on-track chip for resistances; Gear Stats to Look For shows every slot (weapon, off-hand, body armour, helmet, gloves, boots, belt, rings and amulet, including +Level of skills and Spirit on the amulet) with clean tags and a how-to-get tip; Compatible Supports lists one tier per family with Already equipped marks, why it fits and how to get it. No existing test changed.
- Recommendations advice engine (REC2a, version stays 0.21.56): story stage from the Game Log zone or level, imported skill and support gems, stage-aware why and how for defence gaps and weak slots, gear stats for every slot (weapon, off-hand, body, helmet, gloves, boots, belt, rings and amulet), clean skill tags, and one support tier per family with equipped ones marked. Engine only; the tab shows it in REC2b. New: recAdvice.ts, recAdvice.test.ts.
- Recommendations skill pick (REC1c, version stays 0.21.56): the default skill is your main skill only when it is a real active skill, else your first imported active skill, else a skill matched from your equipped weapon (a sword gives Sword Slash, a bow Bow Shot), so a sword hero whose PoB main skill was Thorns no longer lands on the first alphabetical spell. The skill buttons are replaced by a skill dropdown with the search box, Your Skills buttons when you have imported skills, and a note when the weapon match is used. No existing test changed. New: recommendationsFallback.ts, recommendationsFallback.test.ts.
- Ailment and Stun Defence card (D4b, version stays 0.21.56): the Defence tab gets a new card that uses defence/stunDefence.ts to show your Stun Threshold and Ailment Threshold, with the base from your maximum Life, the flat and percent lines on your worn gear, and a note that passive tree and jewel bonuses are not read yet (D8). It adds notes from the 1.0 pack for Stun, Heavy Stun, Freeze, Chill, Shock, Ignite, Bleed and Poison, with your resistances. Both Item Compare counted-notes lists now say stun threshold lines are worked out. New: StunAilmentCard.tsx, stunAilmentCard.test.ts.
- Stun Threshold and ailment thresholds (D4a, version stays 0.21.56): new defence/stunDefence.ts works out your Stun Threshold (your maximum Life, from the 1.0 pack rule) and Ailment Threshold (half your Life), plus flat and percent Stun Threshold and Ailment Threshold lines on worn gear, and carries the pack values for Heavy Stun, Freeze, Shock and Chill. Item Compare now works out Stun Threshold lines: each one shows your Stun Threshold and Ailment Threshold before and after the swap. Changed tests: the three itemVsDefStats and itemVsDefence assertions that expected Stun Threshold to say not worked out. The Defence tab card comes in D4b. New: defence/stunDefence.ts, defence/stunDefence.test.ts.
- Recommendations tab (REC1b, version stays 0.21.56): the Recommendations page is live in the sidebar. It shows Defence Gaps, Weakest Gear Slots, Gear Stats to Look For, Compatible Supports and Top Passive Nodes (within 5 points), each with a priority and a plain reason. The Skill switcher starts on your main skill and lets you search and pick any skill gem, which updates the gear stats and supports at once, with a Reset to main skill button; it works without a character too, while the character sections ask you to import one. New: Recommendations.tsx, recommendationsView.test.ts.
- Recommendations engine, no screen yet (REC1a, version stays 0.21.56): recommendations.ts finds the defence gaps (uncapped resistances, weakest max hit, small pool, little Armour or Evasion), the weakest worn gear slots, the gear stats to look for from the tags and damage types of any skill gem, and the supports that fit that skill (linked ones marked, bad links flagged), each with a reason and a priority. The screen comes in REC1b. New: recommendations.ts, recommendations.test.ts.
- Campaign panel on the Game Log page (P13b, version stays 0.21.56): under the connection bar, the act and chapter, zone, monster level, your level and the level check; the act's story milestones and one-time permanent rewards as icons with hover notes (stat rewards solid, item rewards dashed, one-guide rewards marked), click to tick, saved in this browser; a banner for what waits in your zone; an act switcher; and a Pop out PiP button for a small always-on-top window with the same live view (Chrome or Edge 116 or newer, a message otherwise). New: CampaignPanel.tsx, campaignPanel.test.ts.
- Campaign tracker data and maths, no screen yet (P13a, version stays 0.21.56): campaignData.ts holds the six PoE 2 1.0 acts with towns, area levels and zones, 53 story milestones and 28 one-time permanent rewards (buffs and item buffs), each with an icon id and a tooltip; campaignLib.ts turns the zone, area level and character level Game Log already reads plus the ticked ids into one view for the panel and the PiP box (act, zone, monster level, level check, milestones and rewards with done state, what waits in this zone). Acts 5 and 6 rewards come from one guide and are marked check. New: campaign.test.ts.
- Item compare folds in the item's armour, evasion and energy shield (VS-DEF1, version stays 0.21.56): the numbers on the item (local lines and quality already in them) are set against the piece you wear and added to your Armour, Evasion and Energy Shield as flat changes, so the biggest hit you survive and the energy shield pool move with them; the local energy shield on an armour piece is not counted twice, and a worn piece the app cannot read is left out rather than guessed. Local armour, evasion and energy shield lines on armour pieces now say "in item total above", loot and comfort lines (item rarity, light radius, attribute requirements, gold) say "utility", and Stun Threshold stays "not worked out". The card says your passive tree's percent bonuses are not applied to the item's numbers. Changed tests: itemVsDefence and itemHeader assertions that held the old behaviour. New: itemVsDefStats.test.ts.
- Node Advisor card on the Passive tree (P11b, version stays 0.21.56): under the map, the notables and keystones you can reach within 3, 5 or 8 points, ranked per point or by total gain, by the damage a second they add to your main skill (the skill picked in Show skill, with the condition ticks from the Offence tab), worked out by the P11a library with the Offence tab's own maths. Each row shows the points, the gain, the gain a point, a plain reason and every line on the path that is not counted (defence lines are listed, not scored yet). Click a name to find the node on the map; Save to plan adds the path to the saved Build Planner plan with the note on the node, so Export .build has it (no plan yet: it says to open Build Planner first). It loads the game data with the Offence tab's loaders. No mockup was made for this card; it uses the existing card, table and button styles plus a few lines of CSS. New: tree/advisorView.ts, tree/NodeAdvisorCard.tsx, tree/nodeAdvisorCard.test.ts.
- Node Advisor maths and ranking, no screen yet (P11a, version stays 0.21.56): new tree/nodeAdvisor.ts finds the shortest path (breadth-first over GGG's tree edges, at most 5 points by default) from the character's allocated main-tree nodes to every unallocated notable and keystone, never through an ascendancy node or a class start. It reads the path's lines with the app's own line templates and works out the main skill's damage a second with and without them through the Offence tab's own evaluators (evaluate for spells, atkPick and atkRun for weapon attacks), then ranks the nodes by gain a point (or by total gain). Every line on the path that adds nothing says why (needs a condition, does not reach this skill, not read, a defence line not scored yet), and each node gets a plain reason and a .build note of at most 300 characters for P11b to draw on the Passive tree and write into .build files. Defence lines are listed, not scored: the app has no reader for tree life, energy shield, armour, evasion or resistance lines yet. New: tree/nodeAdvisor.ts, tree/nodeAdvisor.test.ts.
- Minion card on the Offence tab (DX6b, version stays 0.21.56): after the Damage over time card, the approved mockup DMGEXT-C (left) shows every skill gem of the build that summons a minion, step by step from the saved minion data: minion level from the gem level, base damage from the ally damage table times the minion type's damage, the spread hit, the attacks a second, and the damage a second for one minion and for all the minions the gem summons (Skeletal Warrior, gem level 20: 142.0 each, 284.0 for 2). A minion the app cannot work out (a companion, a minion that fights with its own skills, no minion data) says why. Minion supports, the passive tree and gear, minion life and armour and how often the minions reach the enemy are listed as not counted; the card says Path of Building 2's hidden level scaling for minion damage is not in the saved data, and that the numbers are shown apart from your own damage. It loads game/minions.json and game/constants.json, which the deploy already serves. New: offence/minionView.ts, MinionCard.tsx, DotMinionCards.tsx, minionCard.test.ts.
- Five-part patch numbers (VER10, version stays 0.21.56): RePoE's export version is now 1.0.0.2.4, and the version check in gameDataLib.ts allowed at most four parts (0.5.5.10), so fetch-game-data stopped with "the export version file did not contain a patch number" and kept the old 1.0.0 bases. parseExportVersion and parseCurrentPatch now accept up to six parts, so the fetch saves the 1.0.0.2.4 data. Text that is not a patch number is still rejected. Same public static RePoE files as before.
- Minion damage (DX6a, no screen yet, version stays 0.21.56): app/src/offence/minionMaths.ts works out what a summoned minion's basic attack does, as in the approved mockup DMGEXT-C, from the minion data (DX1b) and the gem data: the gem level gives the minion level (level 20 gives 40), the ally damage table gives the base damage (204 at level 40, times the minion's 0.7 for a Skeletal Warrior = 142.8), spread both ways and rounded down (99-185, average 142.0), the attacks a second from its attack time, and the number of minions the gem summons (2 warriors: 284.0 a second). Minions that fight with their own skills, companions, spectres and minions with no attack time say "not worked out" with the reason; minion supports, the passive tree and gear, minion life and armour and how often the minions reach the enemy are listed as not counted. DX6b draws it on the Offence tab.
- Skill & Supports and your plan (G3, version stays 0.21.56): in the Build Planner's Compare setups card (approved mockup GEMS-G-C), Your setup now starts from the same skill in your plan (its level and supports), with a line that says so, or that the skill is not in your plan yet, or that you need a plan first. The new Save to Build Planner button puts Your setup (skill, level and supports) in the plan, keeping your notes on the skill and on the supports it keeps, or adds the skill at the end; the plan above shows it at once and Export .build has it, with a saved line in green. Gem ids come from the saved gem data. The old Skill & Supports sidebar entry stays for now: two existing tests (nav labels, panel art) list it.
- Skill & Supports compare in the Build Planner (G2b, version stays 0.21.56): the Supports that fit button now opens the approved mockup GEMS-G-C with One enemy and Pack columns (the change in damage a second from adding each support to your setup, green for more and red for less, and an Add button that puts it in your setup), and the GEMS-G-B Compare setups card: your setup and up to two more (Add a setup copies yours), each with its supports in slots (up to 5, add from the supports that fit, take out with x), a skill level box, and the G2a numbers: hit, hits per use (one enemy / pack), uses a second, damage a second on one enemy and on a pack, and the change against your setup in words, under the gems-only and pack-of-3 note. Nothing is saved yet: the slots in your plan and the .build file come in G3.
- Skill & Supports compare numbers (G2a, no screen yet, version stays 0.21.56): app/src/offence/gemCompare.ts works out the approved mockups GEMS-G-B (compare two or three setups of one skill) and the One enemy and Pack columns of GEMS-G-C through the same use model as the Offence tab, gems only: hit, hits per use (one enemy / pack), uses a second and damage a second for each setup, the change against your setup in words ("On one enemy 228.9 against 114.5: +100%. On a pack 687 against 1,030: -33%."), why a setup has no numbers (attacks need your weapon), and for every support that fits a skill what adding it changes on one enemy and on a pack. G2b draws it in the Build Planner card.
- Skill & Supports card in the Build Planner (G1b, version stays 0.21.56): under the plan, the approved mockup GEMS-G-A draws the G1a gem data: a Find a gem card (search by name or tag, Skills or Supports chips, the most used tag chips and the count line such as "11 of 454 skills, data 0.5.5.10"), the list (first 60, colour shown), and the picked gem's card. A skill shows its types, attribute, cast time, base damage at levels 1, 10, 20 and its top level (min-max and average) and the names of its other numbers; a support shows what it does, what it needs, what it does not work with, and whether the Offence tab counts it. The Supports that fit button opens GEMS-G-C: every support that fits the skill, then the ones that do not with the reason in words. Damage change per support (GEMS-G-B compare) and the slots come next; the old Skill & Supports sidebar entry is untouched.
- Skill & Supports data for the Build Planner (G1a, no screen yet, version stays 0.21.56): app/src/offence/gemLibrary.ts gives the approved mockups GEMS-G-A (the gem browser) and GEMS-G-C (supports that fit) their data from the saved gem files and rules: every skill and support with its colour and tags in words, search by name or tag, the Skills or Supports type and tag chips (most used first) with a count line such as "11 of 454 skills, data 0.5.5.10", one gem's details (types, attribute, cast time, base damage by level 1, 10, 20 and its top level, the other numbers), what a support does at level 1 in the supports card words, and which supports fit a skill, with the reason in words for those that do not ("needs Projectile or Chains", "does not work with Triggered"). The Build Planner card (G1b) draws it next; the setup compare (GEMS-G-B) and the slots come after.
- Eight more gem stats named in the rules (GEMS10, version stays 0.21.56): the stats that Check gems listed first as "not counted yet" are now in data/gems/gem-rules.json. Two have no effect on the hit (the flask supports' floor marker and Infernal Legion's burning radius, both ignored); six are known but not worked out yet (sealed skills: seals and the sealed flag; Double Barrel's extra crossbow bolts; Second Wind's slower cooldown; and the two supports that stop a skill causing bleeding or breaking armour), so they now say "not worked out yet" instead of "unknown". No damage numbers change. New test: app/src/gemStats10.test.ts.
- Critical Weakness (CRITW10, version stays 0.21.56): when your Path of Building has "Is the enemy Critically Weak" ticked, the weapon attack card now adds the pack's flat critical hit chance (critweakness rule: +1% a stack, up to 10 stacks; the stacks option is used, or 10 when it is empty) after the increased critical chance scaling, with the total kept at 100% or less; the critical hits row and the maths line show it, and it uses the imported Configuration, so no new import is needed. Spells and damage over time are not changed.
- Fully Broken Armour (FBA10, version stays 0.21.56): when your Path of Building has "Enemy Armour is fully broken" ticked, the Offence tab now makes the enemy take the pack's 25% (armour.fully_broken) more physical hit damage with its armour no longer cutting the hit, scaled up by "N% increased effect of Fully Broken Armour" lines such as the Bonded: line on a weapon; the extra 1.0 options that spread it to all hit damage or to cold, fire and lightning are not counted yet.
- Two more reworked uniques in the Item Analyzer note (UNIQ10, version stays 0.21.56): the 1.0.0 patch notes also rework Redblade Banner and The Fallen Formation, so a pasted copy now gets the amber "Reworked in patch 1.0.0" note, as the other 48 do (50 names, still 4 renames). The list is the data file patch/reworked-uniques.json; app/src/reworkedLib.test.ts now expects 50 names, and the new app/src/reworked10.test.ts checks both names.
- Class pictures on the dashboard (CLASS-ART, version stays 0.21.56): the hero card now shows a gold figure for your class in the portrait slot, one picture for each of the ten classes (Witch, Sorceress, Warrior, Mercenary, Ranger, Huntress, Monk, Druid, Duelist and Shadow), where it showed only the class's first letter. They are the app's own files in data/art/class (240 x 320 WebP, about 40 kB each), shipped with the site; nothing is fetched from anyone else. A class with no picture, or an empty class name, keeps the letter. New app/src/classArt.ts and app/src/classArt.test.ts.

### Fixed
- Ailment and penalty numbers for 1.0 (MECH10, version stays 0.21.56): the 1.0 rule pack already held ignite 5 s, poison 4 s, bleed 30% a second for 8 s on monsters and exposure -30%, and the 0.5 pack keeps the old numbers; now Necrotic Poison is listed as known but not in the maths, Electrocute is listed as known with no numbers (none are guessed), and the campaign resistance penalty notes that the Interludes are gone while the Act 5 and 6 steps are marked unverified; the defence view's not-calculated list names Necrotic Poison and Electrocute
- Three small 1.0 audit items (AUDIT10, version stays 0.21.56): the line table knows the 1.0 caster weapon lines (more Physical, Fire, Cold, Lightning, Chaos and Elemental Damage, and the new suffixes on wands, staves and sceptres: Effect of Curses, amount of Decay Inflicted, spell projectiles, Elemental Infusions, Exposure Effect, Withered Magnitude, Power Charges, Puppet Master); the four stat ids no 1.0 support uses any more stay only for 0.5 gem data (patchTo 1.0.0), so check-gems passes and 0.5 Herald of Ash still works; Market Intel on the live site no longer says "Press the button" where there is no button, and the data notice says its patch is the item data source's stamp, not the gem data's

## [0.21.56] - 2026-12-11

### Fixed
- Added Attack Time from 1.0 and the release of 0.21.56 (ATK10): from 1.0 Total Attack Time became Added Attack Time, which goes on the weapon's time before attack speed, and some skills got a minimum use time. The 1.0 gem data has no number for it yet, so the app reads the patch notes' numbers from data/patch/added-attack-time.json (patchFrom 1.0.0; Rolling Slam not worked out yet); a gem data stat wins once there is one, and 0.5 gem data works as before. Jerry's Leap Slam on 1.0: 0.93 a second (2.05 without it, 0.88 on 0.5); Forge Hammer gets its 0.3 s. Carries ASH10 too
- Combust and Herald of Ash on the 1.0 gem data (ASH10): from 1.0 Infernal Cry's Combust hits with your weapon (a damage multiplier, 61% at level 3, all of its physical as fire, with the attack lines of the tree and gear), so it is back on the Other damage card as a hit for each corpse instead of silently missing; with no weapon numbers it says it is not worked out yet. Herald of Ash from 1.0 ignites as though it dealt 30% to 49% of the overkill as fire, so the Damage over time card lists its burn again, with that share and its rate from the rules file (6.6% of the overkill a second at level 4). The 0.5 gem data works as before

## [0.21.55] - 2026-12-11

### Added
- Aftershocks from supports and the release of 0.21.55 (HIT5): Aftershock II's chance of an aftershock (35% at level 1) is now worked out, but only when you tick count aftershocks on its row (off by default; Path of Building does not count aftershocks, so the check against it compares with the tick off): a slam then repeats as another full hit, 1.35 times the hits a second, and it adds to Seismic Cry's aftershock when both are ticked; the support row says so, the Not counted line names it while it is off, and it no longer keeps the check against Path of Building from claiming a match; the Gem checks block on a weapon attack now gives every support its own status (only a support with a stat not worked out yet, or not in the gem data, is listed as not counted here) instead of calling all of them not counted; the release of 0.21.55 carries the whole HIT block above

### Added
- Support gem data (HIT4): the gem data now also reads the supports that live in other.lua (Concussive Runes, Fist Of Kalguur, Vruun's Aftermath), so run node scripts\fetch-game-data.mjs once after this; every stat of the supports on your build has a rule (not damage, no elemental or chaos damage, elemental penetration, or listed as not worked out yet by name); elemental penetration lowers the enemy resistance in the hit against the enemy; the new rules only name stats that the Path of Building 1.0 export (what the deploy fetches) still has

### Added
- Critical hits on weapon attacks (HIT3): a Critical hits row on the damage card (chance from the weapon times the increased crit chance lines, the crit bonus from the rules for the patch, new rule crit.base_bonus 100 in both packs), the hit and damage a second count them; the check against Path of Building gets Critical hit chance, Critical bonus damage and Hit chance rows and divides its DPS by its hit chance; the Build Planner counts the weapon's class and the tree and gear attack speed lines

### Added
- Passive tree and gear on weapon attacks (HIT2): a Passive tree and gear row on the damage card; the hit, damage a second, attack speed and the Where the damage comes from sentence count those lines; lines that depend on the weapon (increased Attack Speed with One Handed Weapons) count when your weapon fits and drop out when it does not, so Leap Slam reads 0.88 a second like Path of Building

### Added
- Supports on weapon attacks (HIT1): the damage card of a weapon attack has one row for each support gem: what it does to the hit (counted, with the hit after it), no hit damage (Stun II is stun only), not worked out yet with the reason (Crater's fissures, Aftershock II's chance), or not in the gem data (Concussive Runes); the average hit and damage a second include the supports the gem rules cover; a skill that adds attack time of its own (Leap Slam adds 650 ms, read from the game data) works on 1 / (the weapon's time + that) in the damage card, the Sources card and the planner, so Leap Slam shows 0.84 a second, not the weapon's 1.86; the check against Path of Building no longer lists supports that are counted or have no hit damage as missing; the weapon card says why it shows its weapon set

## [0.21.54] - 2026-12-11

### Added
- Version 0.21.54, a Show skill dropdown in the header of the Main skill card on the Offence tab: pick any skill group of the import (every group is listed with its level, Path of Building's main skill marked) and every Offence card works out that skill, with no fall back to another one; the weapon card shows the weapon set the picked skill uses; the Main skill card keeps Path of Building's own numbers, dimmed, with a Showing note and a Back button; a skill with no numbers here (a warcry, a herald, a curse, a mark, an item skill the game data lacks) says why instead of guessing; the check against Path of Building says DIFFERENT MAIN SKILL when the pick is not its main skill, and saves nothing; the pick is saved in this browser only (poe2app.mainSkill), and a saved skill the import no longer has is cleared with one line saying so; nothing is fetched

## [0.21.53] - 2026-12-11

### Added
- Version 0.21.53, a new Damage over time card on the Offence tab, after Your other skills: a skill's own damage over time (Contagion), the ignite, poison and bleeding of the shown skill's hits with the chance against the picked enemy (Forge Hammer's fire from Infernal Cry: ignite 60.6 a second while ignited), Herald of Ash's burn as an ignite that does not stack, and a note when the gems have no bleed or poison chance. A Rules differ box says where the live patch's rules and Path of Building's data disagree (1.0: ignite 5 s, poison 4 s, bleeding 30% a second for 8 s), so damage over time cannot be checked against Path of Building yet. Damage over time is shown apart from hit DPS with an expected line, never added in. New: app/src/offence/dotView.ts, DotCard.tsx, dotCard.test.ts.
- Damage over time (DX5a, no screen yet, version stays 0.21.52): ailment.ts works out a skill's own damage over time from its stats (Contagion level 20: 5,635 chaos a minute = 93.9 a second for 5 s), and the ignite, poison and bleeding its hits cause, with the rate, duration and stack limit from the mechanics pack of the live patch (1.0: bleeding 30% a second for 8 s, poison 4 s, ignite 5 s), the ignite chance from the enemy's ailment threshold (Forge Hammer's 303 fire from Infernal Cry: 60.6 a second while ignited, 5.4% a hit against a level 36 enemy), only the strongest instance counted, and an expected number from the chance, hits a second and duration. Herald of Ash's burn is read as an ignite that does not stack with your own. Where the live rules differ from Path of Building's own constants is listed for the check. Shown apart from hit DPS, never added into it. New gem rules: dot.base, ailment.poison_chance, ailment.bleed_chance. New: app/src/offence/ailment.ts, ailment.test.ts. Edits: gemRulesLib.ts, useModel.ts, gem-rules.json.

## [0.21.52] - 2026-12-11

### Added
- Version 0.21.52, a match against Path of Building is saved on this device, and a new Gem checks block under Where the damage comes from counts the gems in the data that are checked, unverified and changed (a data refresh that changes a gem moves it to Changed), and lists each gem in this build with its status and why: supports on weapon attacks, Herald of Ash and Repulsion's Fragility are not counted yet, and Combust can never be checked because Path of Building does not count it. Export checks (shown once this device has a check) saves poe2app-gem-checks.json; node scripts/apply-gem-checks.mjs with that file adds it to data/gems/verified.json for everyone. New: app/src/offence/GemChecksCard.tsx (not GemChecks.tsx, so Windows never mixes it up with gemChecks.ts), gemChecks.test.ts.
- Gem checks saved on a match (O8b, no new block on screen yet, version stays 0.21.51): when the check against Path of Building matches, the gems it covered (the main skill, its supports, the other skills and the curses inside them) are saved on this device by their game data fingerprint, with the day and the data patch (browser key poe2app.gemChecks, numbers and names only), and the card says so. gemChecks.ts works out the Gem checks counts and rows; app/scripts/apply-gem-checks.mjs adds an exported file to data/gems/verified.json. New: app/src/offence/gemLedger.ts, gemChecks.ts, gemLedger.test.ts, app/scripts/apply-gem-checks.mjs.
- Check against Path of Building (O8a, version stays 0.21.51): the bottom of the main skill card (weapon attack or spell) compares the app's average hit, uses a second and hit DPS with the numbers Path of Building exported, against Path of Building's own enemy. When the main skill there is a different one, it says cannot compare yet, shows both sets of numbers and how to fix it; it lists every line not counted yet and only claims a match when none are left and each number is within the tolerance, 1%, a rule in data/gems/dmg-rules.json (check.tolerancePct). Imports from before 0.21.50 are asked to import again. Numbers only: the share code is never kept. New: app/src/offence/pobCheck.ts, PobCheckCard.tsx (named so Windows, which ignores upper and lower case in file names, never loads pobCheck.ts in its place), pobCheck.test.ts, and app/src/caseClash.test.ts, which fails when two files in one folder have names that differ only in case.

## [0.21.51] - 2026-12-11

### Added
- Version 0.21.51, the Offence tab shows the damage of a weapon attack against an enemy you pick (normal pack, rare, boss, pinnacle boss or uber; boss by default, saved in this browser), with the other skills counted: Infernal Cry's gain as fire, Seismic Cry's aftershock (a tick box, off by default) and what Blasphemy's curses do. A new Your other skills card lists each cry, herald and curse with its own damage and when it happens. Build Planner skill lines show the cries, heralds and curses and the damage a second with a cry. Spells have no enemy row or other-skills rows yet; minions are not covered yet. Fix: the damage card no longer picks a cry as the damage skill; the not-worked-out list is shorter. New: OtherCards.tsx, enemyPick.ts, attackView.ts, otherView.ts and their tests.
- Damage card for weapon attacks (DX4c, no screen yet, version stays 0.21.50): attackView.ts works out the weapon hit and attack rate with the cries that empower it (Infernal Cry's gain as fire), Seismic Cry's aftershock (off until you tick that the enemy is heavy-stunned, then counted as another full hit), the hit against the picked enemy (resistance, armour, curses), the pack scenario, and what is not counted.
- Other skills (DX4b, no screen yet, version stays 0.21.50): otherView.ts works out what a build's warcries, heralds and curses do against the picked enemy (each one's own damage, when it happens, the curses with their level caps, Blasphemy's weaker effect and half effect on a boss), and the Build Planner lines for them. A skill that depends on a gem or rule the app does not read yet says not worked out yet. The planner shows an attack's damage a second with the cries that empower it.
- Enemy pick and fixes (DX4a, no screen yet, version stays 0.21.50): enemyPick.ts keeps the enemy you pick (standard boss by default) and the heavy-stunned tick in this browser under their own key poe2app.enemy, and holds the words for an enemy, the shared basis the Offence tab and the Build Planner are worked out from, and the loader for the monster tables. The damage card no longer picks a warcry, herald, curse or mark as the damage skill. Cry, herald and Combust events now say their damage type. Fix: the Path of Building Configuration reader pattern is back to its right form after a one-character slip in DX2. New test fixture other.fixture.ts (a build with a slam attack, cries, heralds and Blasphemy curses, from the game data).
- Curses (DX3b, no screen yet, version stays 0.21.50): curses.ts reads the curses of a build from its socket groups (the first gem and the extras, such as the curses inside Blasphemy), counting a gem only when its own data says it is a curse, and works out what the enemy takes: elemental and chaos resistance, armour taken off, the enemy level cap, Blasphemy's weaker effect, half effect on a unique enemy. A stat with no rule (Repulsion's fragility) is listed, not counted. Marks are listed as not worked out. providersFor finds a build's other warcries and heralds. New rules in gem-rules.json; check-gems also reads the support parts.
- Warcries and heralds (DX3a, no screen yet, version stays 0.21.50): providers.ts works out a warcry's cycle, the attacks it empowers, their uptime, Infernal Cry's gain as fire, Seismic Cry's own hit, Combust per corpse and Herald of Ice and Thunder explosions, from the gem data and rules batch 1 (gem-rules.json). Parts PoB does not count (Combust, the Seismic aftershock) are marked. The use model takes a gain-as input; check-gems reads active skill stats; Cooldown Recovery no longer shows as an uncounted stat.
- Enemy model (DX2, no screen yet, version stays 0.21.50): the enemy presets (normal, rare, standard boss, pinnacle boss, uber) are rules in data/gems/dmg-rules.json by patch, with Path of Building's defaults (pinnacle boss, level 82 at least, +50% elemental resistance, power 20, curses half as strong); the import keeps PoB's enemy options (boss kind, level, warcry power, resistances); resistance, curse and damage-taken maths, including the curse level cap, are ready for the cards (DX4). New: dmg-rules.json, enemy.ts, enemy.test.ts.
- Minion data and game tables are fetched (DX1b, no screen yet, version stays 0.21.50): the 32 minion types and 53 minion skills from Path of Building 2's Minions.lua and minion.lua, and the level tables and game constants from Misc.lua, saved as data/game/minions.json and constants.json with a stamp, the 20% guard and a size check, restored by the hourly deploy. Gem data also keeps which minion types a skill summons (parser 3, one refetch). Jerry runs the fetch script once. New: minionDataLib.ts, minionData.test.ts.

## [0.21.50] - 2026-12-11

### Added
- Version 0.21.50, Jerry's import lines read: flat added damage to attacks is counted and added to the weapon hit before the skill multiplier; Bonded lines, the ailment-count line and Ancestrally Boosted lines are tick boxes, off by default; leech lines and Defend with lines are set aside, not listed as not understood; when the main skill in Path of Building is an item skill or has no DPS, the damage cards show the first damage skill the app can work out and say why. New: app/src/lineFix.test.ts.

### Fixed
- Gem data keeps what the parser dropped (DX1a, no screen yet, version stays 0.21.49): a stat set's own level numbers (Herald of Ice's explosion multiplier, about 74 skills, and set crit chances), the other skills a gem grants (Infernal Cry's Combust, banner effects, warcry shockwaves, crossbow ammo, minion commands; hidden part supports such as Blasphemy's curse aura are kept apart from the support gems), a scaled mark on stats that grow with the level's effectiveness, the flags the old parser lost after a named number, and any new named level number a later patch adds (so the 1.0 data refresh needs no code change). The gem data carries a parser number, so the next fetch rewrites gems.json and gem-skills.json once even when Path of Building did not change. New: app/src/gemParts.test.ts. Edits: app/src/gemDataLib.ts, CHANGELOG.md.

## [0.21.49] - 2026-12-11

### Added
- Import keeps every active gem of a socket group, version 0.21.49: before, only the first active gem of each group was kept, so the curse that sits with Blasphemy was dropped. Now both come in: the Build Planner skills list and the skills table on the Offence tab show Blasphemy and its curse (Elemental Weakness and the like) as their own rows with the group supports, a short line on both rows says they share a socket group, and the curse says its damage is not worked out yet (curse damage rules come later). Builds saved before this still load as they were; import the character again to get the curse, then use Start again from my character on the Build Planner. Fixes: offence/skills.ts keeps the other switched on active gems of a group (up to 8, saved on the character), buildFileLib.ts adds them to the plan, view.ts and planSkillsView.ts list them. New: app/src/importGroups.test.ts. Edits: app/src/offence/skills.ts, app/src/buildFileLib.ts, app/src/offence/view.ts, app/src/offence/planSkillsView.ts, app/src/PlanSkills.tsx, CHANGELOG.md, AGENTS.md; release.mjs bumps package.json, package-lock.json and BUILD-LOG.md.

## [0.21.48] - 2026-12-11

### Added
- Passive tree and gear feed damage on the Offence tab, version 0.21.48 (approved: one card, mockup O7-B's split bar, then O7-A's sources table): a new Where the damage comes from card shows how much increased damage comes from the passive tree and from gear, then a table of skill gem, supports, passive tree, gear and total (increased, more or less, speed and base), and, for a spell main skill, the hit with tree and gear next to the gems-only hit. Lines that need a condition are listed with tick boxes, off by default and saved on this device; lines the app does not understand yet are listed by name; a character imported before the tree or gear lines were kept is asked to import again. Every result says Unverified until it is checked against Path of Building. New: app/src/offence/SourcesCard.tsx, app/src/offenceSources.test.ts. Edits: app/src/OffenceView.tsx, app/src/offence/view.ts, app/src/offence/supportsView.ts, app/src/offence/supportsView.test.ts, app/src/offenceSupports.test.ts, app/src/styles.css, CHANGELOG.md, AGENTS.md; release.mjs bumps app/package.json, app/package-lock.json and BUILD-LOG.md.
- Damage engine groundwork (O7b1, no screen yet): one mod pool from the allocated passives (their text from GGG's tree export) and the worn gear (no flasks or charms, only the weapon set in use; weapon lines the weapon card counts stay there) feeds the use model, so increased damage, more damage and speed from the tree and gear change the hit and uses a second. Condition ticks are saved on this device. app/src/offence/sourcesView.ts turns it into the bar and table of the approved O7 card. New: app/src/offence/modPool.ts, app/src/offence/sourcesView.ts, app/src/offence/sources.fixture.ts, app/src/offence/modPool.test.ts. Edits: app/src/offence/useModel.ts, CHANGELOG.md.
- Damage engine groundwork (O7a, no screen yet): passive tree and gear text lines become damage mods through a data table of line templates, data/gems/mod-lines.json (increased and more damage by damage type, spell or attack and skill type; cast and attack speed). Lines with a condition (if, while, when, against, with and so on) are split out and stay off until ticked; critical hits, penetration, damage gained as extra, gem levels and per-stat lines are read but wait for later steps; lines the table does not know are kept as unknown so they can be listed. New 1.0 wording is a data edit. New: data/gems/mod-lines.json, app/src/modLinesLib.ts, app/src/modLinesLib.test.ts. Edits: CHANGELOG.md.

## [0.21.47] - 2026-12-11

### Added
- Build Planner: a build made for another tree version than the app's tree data now gets a plain warning when the plan is made, even when no passive is missing. Between versions some passive ids are reused for a different passive, so an older build could produce a plan, and a .build file, with passives you never picked. The warning says which two tree versions differ and to switch the build to the current tree in Path of Building 2, save, and import it again. It stays quiet when the versions match or one is not known (TREE10B, version 0.21.47). New app/src/treeDrift.test.ts.

### Changed
- Build Planner: the amber older-than-the-game bar from the Dashboard and Character pages now also shows at the top of this page, with and without a plan.


## [0.21.46] - 2026-12-11

### Fixed
- Passive tree: reads GGG's 1.0.0 passive tree export. 1.0 removed the global list of connections, so the tree page showed every node with no lines between them. The tree now takes each straight link from the node's own out list and each curved one, with its orbit centre, from its connections list. Links from a class start to an ascendancy start stay hidden, and the older export shape is still read. The new classes and ascendancies (Duelist, Shadow, Master at Arms, Knight, Assassin, Infiltrator) need no change. Run node scripts\fetch-game-data.mjs, or wait for the hourly update, to rebuild the saved tree. New app/src/treeConnections.test.ts (TREE10A, version 0.21.46).

### Changed
- Game data fetch: a new passive tree is not used when it has no connections between nodes, or 20% or more fewer than the saved tree, so a change in the export's shape can no longer replace a good tree with one that has no lines. The saved tree is kept and the run says why (TREE10A, version 0.21.46).


## [0.21.45] - 2026-12-11

### Added
- Side rail: the gold winged figure now sits at the bottom of the left side rail, under Settings (RAILART1, version 0.21.45, approved look D1). It is decoration only: it ignores clicks and drags, is hidden from screen readers, stays at the bottom of the visible rail while the page scrolls, and is hidden when the window is shorter than 900 pixels or 720 pixels wide or less, so it never covers a menu item. The picture is the app's own file data/art/rail-figure.png (about 33 kB), shipped with the site; nothing is fetched from anyone else.

## [0.21.44] - 2026-12-11

### Added
- Game Log: how to connect a Client.txt the browser will not open (GLOGFIX1, version 0.21.44). Chrome and Edge block any file under Program Files, and a folder junction is blocked too, so the help now shows the two PowerShell lines that make a hard link in the Documents folder (the Target is changed to where the game is installed, on the same drive) and says what to do when a game patch replaces Client.txt and breaks the link. The old list of Program Files paths to pick is gone.

### Changed
- Game Log: when the browser refuses the file picker, the page says so in plain words and points at the hard link steps, instead of staying silent. The file picker now opens in Documents.

### Fixed
- Game Log: Time in zone and the run timer no longer keep counting after the game is closed. When the log has had no new lines for 5 minutes (one named setting, QUIET_MS) they stop at the last line seen, and the tile reads Last seen in zone with a note that the game looks closed. They start again by themselves when new lines arrive.

## [0.21.43] - 2026-12-11

### Added
- Build Planner gear notes show the full item inline (BPICONS1b, version 0.21.43, approved mockup look A): under each item name, its class, item level, quality, armour, evasion, energy shield or ward, runes and Corrupted from the import, the base item's level and attribute needs and block chance (marked base), then every line the import kept, with implicit, rune, enchant, crafted, fractured and desecrated lines tagged. A weapon also shows its damage by type, attacks per second, critical hit chance and weapon DPS, worked out on this PC by the existing weapon engine from the base numbers and the item's own lines (before skills, supports, passive tree and enemy); lines the engine does not count, such as Bonded lines, are marked not counted. Data: character.gear from the import and the app's own copy of the base items; nothing is fetched from anyone else. Items with no import data keep their short lines. Skills and supports are unchanged. New app/src/GearFull.tsx and app/src/planGear.test.ts.

### Changed
- Build Planner: Start again from my character is now the normal gold button (no layout change).

### Fixed
- Build Planner: the missing passive warning now names the node ids, the app's tree patch and the tree version of the Path of Building 2 build, and says to switch the build to the current tree in Path of Building 2, save, and import it again. Before, it only gave a count.

## [0.21.42] - 2026-12-11

### Added
- Build Planner skills in the in-game look, with numbers (BPICONS1a, version 0.21.42, approved mockup look C with stats): each skill gem sits in a ring of its gem colour with its picture, supports as linked round pictures, and a Stats button. A weapon attack shows its hit and DPS; Stats opens damage by type, average hit, attack speed, crit, cooldown and DPS (existing engine, weapon and skill only, Unverified). Each support says what it does (small wording table) with an honest mark: counted on the Offence tab, partly counted, not in the damage number yet, no damage effect, or no data. The Skills card now sits under Passives. New: PlanSkills.tsx, offence/planSkillsView.ts, planSkills.test.ts. Edits: BuildPlanner.tsx, styles.css, CHANGELOG.md, AGENTS.md.

## [0.21.41] - 2026-12-11

### Added
- Item and gem pictures now ship in the public site and the installed app (ICONS1, version 0.21.41): GitHub Pages shows the pictures instead of letter boxes. The 2,325 saved pictures (items, bases, families, uniques, skill and support gems, about 6.8 MB with their index) are committed under data/icons/items, and the app still asks no other site for them. They are still downloaded only on your own PC with node scripts\fetch-data.mjs --icons and never in the GitHub Action, so to publish new ones run that, then git add data/icons/items and push. The service worker does not precache them: it keeps each picture in its own cache the first time it is shown, and that cache survives updates, so shown pictures also work offline. The footer has a new credit line, Item and gem icons (c) Grinding Gear Games, beside the not-affiliated notice (kept). Removed: the .gitignore line for data/icons/items, the iconsAllowed gate in vite.config.ts and the copy-or-delete step in vite-plugin-release.ts (the build now only stops if the saved pictures do not reach dist); .webp is marked binary in .gitattributes. New: app/src/iconsPublic.test.ts. Edits: .gitignore, .gitattributes, app/vite.config.ts, app/vite-plugin-release.ts, app/src/nodeFs.d.ts, app/src/iconsLib.ts, app/src/iconsLib.test.ts, app/src/AppShell.tsx, app/src/SkillIcon.tsx, app/scripts/fetch-data.mjs, README.md, CHANGELOG.md, AGENTS.md; release.mjs bumps app/package.json, app/package-lock.json and BUILD-LOG.md.

## [0.21.40] - 2026-12-11

### Added
- Supports change damage on the Offence tab, version 0.21.40 (approved mockup O6-A): when the main skill is a spell, a new card works it out here with its support gems: one row per gem with what the app counted (more or less damage, cast speed, extra areas, repeats, projectiles, chains, cannot crit) and the hit after it, then hit, hits per use, uses a second and damage a second for one enemy or a pack (3 enemies in every area by default; change it on the card, with an all projectiles hit switch). Supports that do not fit, are not in the gem data or have stats with no rule yet are listed as not counted. Gem numbers show their data patch and commit, and every result says Unverified until it is checked against Path of Building. New: app/src/offence/SupportsCard.tsx, app/src/offenceSupports.test.ts. Edits: app/src/OffenceView.tsx, app/src/offence/view.ts, app/src/styles.css, CHANGELOG.md, AGENTS.md; release.mjs bumps app/package.json, app/package-lock.json and BUILD-LOG.md.
- Gem data groundwork (O6a, no screen yet): app/src/gemDataLib.ts reads Path of Building 2's Gems.lua, support and skill files when the game data is updated (never while a page runs) and saves data/game/gems.json (gems, supports with the skill types they fit and their numbers, one fingerprint per gem) and data/game/gem-skills.json (stat sets of the skills gems grant), both stamped with the data patch, source commits and a fingerprint, so the 1.0 refresh is a data swap plus a re-check. A list over 20% shorter is refused; the last copy stays as gems.prev.json. Run by fetch-game-data.mjs; the hourly deploy restores both files. New: app/src/gemDataLib.ts, app/src/gemDataLib.test.ts. Edits: app/scripts/fetch-game-data.mjs, .github/workflows/deploy.yml, CHANGELOG.md, AGENTS.md.
- Gem rule registry (O6b, no screen yet): data/gems/gem-rules.json says what each support stat id does to a hit (more, increased, speed, projectiles, chains, extra areas or uses, crit, no crit, or no damage effect), for a patch range, with a confidence and sources, so the 1.0 data swap only needs new rules where stat ids changed. app/src/gemRulesLib.ts checks the file (vectors must match the maths), picks the rules for the data patch, reports which supports are counted and which stat ids are not, and reads the gem check ledger data/gems/verified.json (a checked gem turns to changed when its fingerprint moves). New: data/gems/gem-rules.json, data/gems/verified.json, app/src/gemRulesLib.ts, app/src/gemRulesLib.test.ts. Re-check without going online: from app run node scripts/check-gems.mjs; it prints the coverage, the ledger and the gems added, removed or changed since gems.prev.json (diffGems in gemDataLib.ts), writes data/game/gems-report.json and fails only on a broken rules file or a vanished rule stat id. New: app/scripts/check-gems.mjs, app/src/gemCheck.test.ts. Edits: app/src/gemDataLib.ts, app/src/gemDataLib.test.ts, CHANGELOG.md, AGENTS.md.
- Support maths (O6c, no screen yet): app/src/offence/useModel.ts works out one use of a skill as hit parts that reach enemies, for one enemy and for a pack (3 enemies in every area by default; extra projectiles hit one enemy once unless all projectiles hit is ticked): the hit after the supports' more and increased damage (by damage type), hits per use (projectiles, chains, extra areas, repeats), uses a second (cast or attack speed) and damage a second. app/src/offence/supportMaths.ts reads each support stat through the gem rules, lists every stat with no rule and every support that does not fit the skill. Spells use the gem data; weapon attacks pass in the O5b hit and rate, so those numbers stay. Checked against the plan's Ice Nova example (alone 163.5 and 490.5 a second, with Spell Cascade 114.5 and 1030.1, with Spell Echo 228.9 and 686.7). New: app/src/offence/useModel.ts, app/src/offence/supportMaths.ts, app/src/offence/useModel.test.ts. The app loads game/gems.json, game/gem-skills.json, gems/gem-rules.json and gems/verified.json fresh each time (app/src/offence/gemLoader.ts, parseGemSkills); the service worker never caches /gems/; the hourly deploy runs check-gems.mjs after the game data fetch so gems-report.json is published; the character import keeps support gem levels (old imports read as level 1, import again to get them). New: app/src/offence/gemLoader.ts, app/src/offence/gemLoader.test.ts. Edits: app/vite-plugin-release.ts, .github/workflows/deploy.yml, app/src/offence/skills.ts, app/src/offence/skills.test.ts, CHANGELOG.md, AGENTS.md.
- Supports card groundwork (O6d1, no screen yet): mainSkillUse in app/src/offence/skillMaths.ts is the first caller of the use model: it finds the main skill and its supports in the gem data (by gem id, then by name), works them out for one enemy and a pack (3 per area by default) and keeps the hit after each support; app/src/offence/supportsView.ts turns that into the rows, chips, tiles and maths of the approved mockup O6-A. Spells only; weapon attacks keep their numbers. New: app/src/offence/supportsView.ts, app/src/offence/supportsView.test.ts. Edits: app/src/offence/skillMaths.ts, CHANGELOG.md, AGENTS.md.

## [0.21.39] - 2026-12-10

### Added
- Game Log page, version 0.21.39 (approved mockup GLOG, variant C): a new Game Log entry under Loot Tracker in the sidebar. Pick your own Client.txt once (Chrome, Edge or Opera); the app only reads it and shows your zone, area level, level, time in zone, the XP check, a run timer that starts by itself on the first zone change (New run and Finish run any time) with a split per zone, your deaths, a run summary and a notice when a whisper arrives. Three columns with room to read, one column on narrow windows. app/src/gameLogFile.ts opens the file with the browser's file picker (read only, picked by you), keeps the file handle in IndexedDB so Reconnect is one click (the browser asks again), and reads only the new bytes every 1.5 seconds while the app is open. The Loot Tracker's right panel now has the switch Start a new Loot Tracker map on each new map zone, shared with the Game Log page, in place of the note that this arrives with the game log work; the Loot Tracker reloads when the log starts a map. The campaign map waits for the 1.0 data update. Game Log uses spare background 13. New: app/src/gameLogFile.ts, app/src/gameLogLink.test.ts. Edits: GameLog.tsx, navItems.ts, nav.test.ts, AppShell.tsx, backgroundLib.ts, backgroundLib.test.ts, styles.css, LootTracker.tsx, lootPage.test.ts, AGENTS.md, README.md, CHANGELOG.md.
- Game Log page parts (GLOG1b, not in the sidebar until part 3): app/src/GameLog.tsx draws the page (approved mockup GLOG, variant C): a connection bar (not connected, connected and live, stopped updating, Reconnect, or a plain message when the browser has no file picker), connect help with the usual Client.txt places and what is read, Now (zone, area level, your level, time in zone), the XP check, a run timer with a zone timeline (the latest 8 zones, Show all scrolls the rest), the death log, a run summary, options, past runs and a whisper notice (notice only: no reply, no invites). New: app/src/GameLog.tsx, app/src/gameLogPage.test.ts.
- Game Log groundwork (GLOG1a, no screen yet): app/src/gameLogLib.ts reads lines of the Client.txt you pick yourself: zone changes from [SCENE] Set Source (You have entered as a fallback), the area level from Generating level N area, level-ups from is now level, deaths from has been slain (only your own character: the name from your level-up lines or one you set) and whispers for a notice only (@From and @Name forms). Chat lines are checked first, so a chat message cannot fake a zone, level-up or death. XP check: full XP within 3 levels plus 1 per 16 character levels (from the community wiki, to be checked against 1.0). A map zone is area level 65 or more and not a town or hideout (one function, easy to change after 1.0). Run splits per zone, a death log, a run summary, and a new Loot Tracker map for each new map zone (an empty last map is reused). Reading picks up from the last byte read and starts again when the file shrinks. Saved in this browser only (localStorage key poe2app.gamelog, version 1); whisper text is never saved. Nothing is fetched and no league or patch is named. New: app/src/gameLogLib.ts, app/src/gameLogLib.test.ts.

## [0.21.38] - 2026-12-10

### Added
- Loot Tracker page, version 0.21.38 (approved mockup LOOT, variant B): a session bar (name, running time, + New map, Stop session); Add a drop with the item name suggested from the saved prices, how many, and the value each filled in from the saved prices and editable, in Exalted or Divine, plus Quick add +1 buttons; drops grouped by map with a remove button; a side panel with session value, value per hour, maps and drops (Exalted with Divine beside it) and the top drops; and past sessions you can open. Save a backup file downloads a JSON file and Load backup reads one you pick. Everything stays in this browser only. Splitting a session into maps from Client.txt comes later with the game log work, so there is no Client.txt button yet. The sidebar's Loot Tracker entry is now live. New: app/src/LootTracker.tsx, app/src/lootPage.test.ts. Edits: navItems.ts, AppShell.tsx, styles.css, AGENTS.md, README.md, CHANGELOG.md.
- Loot Tracker groundwork (LOOT1a, no screen yet): app/src/lootLib.ts keeps sessions, maps and drops typed in by hand, in this browser only (localStorage key poe2app.loot, with version 1); adds up each map and session, value per hour (from one minute on) and the top drops; stores every value in Exalted each and shows Divine with the saved Exalted-per-Divine rate, never a guessed rate; prices item names and suggests them only from the app's own saved poe.ninja lists (uniques from the unique lists); and writes and reads a backup file (loading adds only the sessions it does not have; a running session comes in stopped). Nothing is fetched and no league or patch is named. New: app/src/lootLib.ts, app/src/lootLib.test.ts.

### Fixed
- Gear notes card: when a unique's own picture fails to load, the word Unique no longer shows twice (the gold Q box's own chip stays and the tag after the name hides). New uniqueTag in iconsLib.ts; ItemIcon.tsx gains an optional onBroken; GearNotes.tsx uses both.

## [0.21.37] - 2026-12-10

### Added
- Skill and support gem pictures on the Build Planner's Gear notes card, for Jerry's own PC only (approved mockup SK1, variant A). With --icons, never on CI, fetch-data.mjs also reads RePoE's skill_gems.min.json and saves once each, as WebP in the same local icon folder, every skill and support picture; a failure is only a warning. The add-only index gains optional skills, supports and colors maps, keyed by the gem name without its level numeral, so Execute II and Execute III share one picture (old indexes stay valid). A 24px skill picture replaces the purple diamond before each skill name and each support chip gets a 16px picture left of its text. With no picture (the public site ships no GGG art) a skill shows a 24px rounded letter box in its gem colour (white gems in silver-white) and supports stay text-only chips. New: app/src/SkillIcon.tsx, app/src/skillIcon.test.ts. Edits: app/src/iconsLib.ts, GearNotes.tsx, styles.css, app/scripts/fetch-data.mjs, AGENTS.md, CHANGELOG.md.

### Fixed
- Gear notes card: a unique showing the gold Q box no longer shows the word Unique twice (the Q box's own Unique chip stays, the old tag after the name goes); a unique with its own picture keeps one Unique tag.

## [0.21.36] - 2026-12-10

### Added
- Base, family and unique item pictures, for Jerry's own PC only (approved mockup, variant C). With --icons, never on CI, fetch-data.mjs also reads RePoE's base_items.min.json and uniques.min.json and saves once each, as WebP, every base's picture, one family picture per item class (lowest-drop released base, no Demigod ids) and the pictures of uniques poe.ninja lacks; a RePoE failure is only a warning. The add-only index gains optional bases and classes maps (old indexes stay valid); at most 1500 new icons a run. A unique shows its own picture, else a gold Q box with its type beside it, never base art; other items show their own, base, then family picture, then the letter. The public site still ships no icons, so there uniques show the Q box. New: app/src/iconFallback.test.ts. Edits: app/src/iconsLib.ts, ItemIcon.tsx, GearNotes.tsx, styles.css, app/scripts/fetch-data.mjs, AGENTS.md, CHANGELOG.md.

## [0.21.35] - 2026-12-10

### Added
- Item icons, saved once, for Jerry's own PC only (approved mockup P12-markets-row-icon-desktop.png). With --icons, fetch-data.mjs downloads each new icon once from the address poe.ninja gives for it (GGG's picture server), saves it as a small WebP in data\icons\items with an add-only index of name to file, and skips icons it already has; a failed icon is only a warning; Without --icons, and on any CI machine (GITHUB_ACTIONS or CI set) even with --icons, it downloads no icons. The folder is kept out of git like the prices. The deploy workflow is unchanged: the hourly deploy never fetches or ships icons. A local build copies the saved icons into the build only outside CI; a CI build leaves them out even if the folder exists. The app only loads ./icons/items/... from its own site, and only in a build made with icons; otherwise (and for rares, plain bases and items poe.ninja has no picture for) it draws a lettered placeholder and asks for nothing. Icons show next to each item title on the Build Planner's gear notes card and in the Markets name cell. To see the icons locally, in PowerShell: Set-Location D:\PROJECTS\POE2APP\app; $env:POE2APP_CONTACT = 'https://github.com/JR683/POE2APP'; node scripts\fetch-data.mjs --icons --force; npm.cmd run build; npm.cmd run preview; then open http://localhost:4173/ (or use npm.cmd run dev instead of build and preview, and open http://localhost:5173/). The public site stays without icons. New: app\src\iconsLib.ts, ItemIcon.tsx, iconsLib.test.ts, nodeFs.d.ts. Edits: app\scripts\fetch-data.mjs, app\vite.config.ts, app\vite-plugin-release.ts, .gitignore, app\src\GearNotes.tsx, MarketView.tsx, styles.css, AGENTS.md, CHANGELOG.md.

## [0.21.34] - 2026-12-10

### Changed
- Build Planner, Gear notes in the file card: item blocks (approved mockup P12-gear-mixed-desktop.png). Each item that grants a skill shows its name and base as the title, each skill it grants indented under it, and that skill's support gems as chips on the row below, indented further; the eight other slots show the item you wore at import with its two short lines; "+ add to this note" stays. The saved plan now keeps item bases and worn items. What to do once: press "Start again from my character" on the Build Planner page (import the character again first if it is older than 0.21.22), export the .build file, and hover each slot once in game to check the note looks right (GGG's docs show no picture of the hover). New: app\src\gearCard.test.ts. Edits: app\src\gearRows.ts, GearNotes.tsx, planStore.ts, styles.css, gearNotes.test.ts, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.33] - 2026-12-10

### Changed
- Build Planner gear notes in the .build file (logic; the card look follows in 0.21.34): each slot's note is now item blocks, one line each: the item in silver with its base in grey, each skill it grants in gold, its supports in grey under it, a blank line between items (GGG's documented colour tags; SLOT_TAGS in gearBlocks.ts switches to plain lines if the game ever shows the tags as text). The eight slots that are not weapons (helmet, body armour, gloves, boots, amulet, belt, both rings) now get the item you wore at import: name, base and two short lines, its defences, then life and resistances (a snapshot, not advice); a worn unique gets its unique name in the file. The plan now holds each item's base and the worn items. AGENTS.md trimmed; P15 Tauri wrapper dropped (the app stays a web app). New: app\src\gearBlocks.ts, gearBlocks.test.ts. Edits: app\src\buildFileLib.ts, gearRows.ts, buildSlots.test.ts, buildFile.test.ts, gearNotes.test.ts, AGENTS.md, CHANGELOG.md.

## [0.21.32] - 2026-12-10

### Added
- Versus your build card for jewels, with a socket picker (approved mockup). A pasted jewel (Item Class: Jewels) is compared through the defence engine with each jewel your character has in an allocated socket ("Jewel 1: Brute Gem", "Jewel 2: ...") and with an empty socket; the best choice is picked first and marked "(best)", and the pick is kept for that paste only. The chips are numbered rather than named after the place on the tree, since the import does not keep where each socket is. The character import now keeps up to 32 worn items (was 24), so socketed jewels are not cut off by many flasks and charms. Not counted: radius effects of jewels on the tree and percent bonuses. New: app\src\vsJewels.ts, vsJewels.test.ts. Edits: app\src\gear.ts, itemVsDefence.ts, DefenceVsCard.tsx, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.31] - 2026-12-10

### Added
- Versus your build card for shields, bucklers, foci and quivers (approved mockups). Pasting one in the Item Analyzer now shows the off hand compare from 0.21.30: "If this shield replaces Nightfall (Runemastered Glacial Fortress) in your off hand, weapon set 2", tiles for block chance, the life, energy shield or mana that moves most, and the skills from that slot (or the resistance that moves most), plus the bow's damage a second for a quiver on a bow build, then the usual resistance and biggest hit tables and the lines lost and gained. A focus says it shares the off hand with a shield; a quiver without a bow says it cannot tell. New: app\src\vsOffhandCard.ts, vsOffhandCard.test.ts. Edits: app\src\DefenceVsCard.tsx, versusCard.test.ts, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.30] - 2026-12-10

### Added
- Off hand compare for the Versus your build card (logic only; the card comes in the next release). Shields, bucklers, foci and quivers are compared with the off hand of the weapon set your main skill uses, through the defence engine like armour, plus block chance and the skills from that slot. Block comes from the pasted item's Block chance header, else the shield's base block and its increased Block chance lines; only a shield or buckler blocks. Losing a granted skill or 5 points of block turns Better into Mixed. A quiver is compared only for a bow build, and its added damage to attacks is added to the bow's damage a second. Next to a two-handed weapon a shield or focus is not compared. bases.json keeps each shield's base block from the next game data fetch on. New: app\src\vsOffhand.ts, vsOffhand.fixture.ts, vsOffhand.test.ts. Edits: app\src\gameDataLib.ts, itemVsDefence.ts, itemVsDefence.test.ts, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.29] - 2026-12-10

### Added
- Versus your build card: weapon-set picker and dual wield (approved mockups). A pasted weapon can now be compared with the weapon in either weapon set: chips under the card name both sets, the set your main skill uses is picked first and marked "(your main skill)", and picking the other set swaps the whole card to that weapon and its skills (the choice is kept for that paste only). The other set comes from the worn items saved at import, so characters imported before 0.21.22 only show the main skill's set until imported again. When the picked set holds a one-handed weapon in each hand and the paste is one-handed, a second row of chips picks the hand (the better hand is picked first and marked "(best)"), and the tiles show Both hands DPS (the plain average of the two hands, as attacks alternate), This hand, Other hand and Attacks a second. The rule pack has no dual-wield attack speed rule, so none is added (said in Show the maths). Nothing new is fetched. New: app\src\vsWeapons.ts, vsWeapons.test.ts. Edits: app\src\ItemVsCard.tsx, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.28] - 2026-12-10

### Fixed
- Versus your build card leftovers. Maximum resistance lines (one type, all elemental, all) now raise or lower your resistance cap on the defence card, so resistance over the cap can count. "+N to Level of all Attack Skills", and "Melee Skills" for a skill used only with melee weapons, add a sentence to the weapon verdict with the main skill's level and hit multiplier before and after (not in the weapon numbers; other level lines are still listed as not worked out). The Ring 1 or Ring 2 pick is forgotten when a new ring is pasted. The Dashboard shows the build verdict next to the price verdict only for the same paste (a fingerprint of the item's name, base, level and lines), not any item with the same name and base. Nothing new is fetched. New: app\src\vsLeftovers.test.ts. Edits: app\src\itemStats.ts, itemVsDefence.ts, itemVsBuild.ts, ItemVsCard.tsx, itemCheck.ts, itemVsView.ts, DefenceVsCard.tsx, LastItem.tsx, versusCard.test.ts, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.27] - 2026-12-10

### Fixed
- Hidden base damage on weapons. Some weapon bases deal part of their base damage as cold, fire, lightning or chaos through a hidden implicit (Frostbreath's Runeforged Slim Mace is half cold, Molten Hammer half fire). The game data import now reads those shares from RePoE's mods file and keeps them in data\game\bases.json; the mods file is downloaded only when a weapon implicit is new. The weapon maths splits the base first, rounded down like Path of Building, so the weapon you wear now matches the game on the Versus your build card and the Offence tab, and Show the maths names the split. A base name with several versions (one per unique) now says so instead of "old game data". Nothing is fetched while the app runs. New: app\src\hiddenSplit.test.ts. Edits: app\src\gameDataLib.ts, app\scripts\fetch-game-data.mjs, app\src\offence\weapon.ts, bases.ts, view.ts, app\src\itemVsBuild.ts, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.26] - 2026-12-10

### Fixed
- Versus your build card fixes. A pasted weapon's damage, speed and crit now come from its own header lines, the game's final numbers: Frostbreath showed 368 damage a second because its hidden cold base damage was missed, and now reads 305. Show the maths says whether the header or the mod lines were used. Two-line mods count as two lines on both cards, Unscalable Value lines count, and flavour text before Corrupted is not read as mods. A main skill that is a known non-attack item skill (Harbinger of Madness) gets a weapon-damage-may-not-matter verdict. The defence card shows the item's base Armour, Evasion and Energy Shield, and a big drop is never called Better or About the same. Nothing new is fetched. New: app\src\itemHeader.test.ts. Edits: app\src\itemParser.ts, itemVsBuild.ts, itemVsDefence.ts, itemVsDefence.test.ts, ItemVsCard.tsx, DefenceVsCard.tsx, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.25] - 2026-12-10

### Added
- Versus your build card for armour, belts, rings and amulets in the Item Analyzer. Paste one and read it: the card finds the item you wear in that slot (from the worn items saved by the 0.21.22 import), adds the difference in its resistance, life, mana and energy shield lines to your imported defence numbers and runs the defence engine before and after. It shows a plain verdict with a reason, your resistances now and with the item (over the cap too), the biggest hit you survive for each damage type with drops marked, the lines you lose, gain and keep (runes can be moved), and what is not counted. For a ring you can switch between Ring 1 and Ring 2; the better one is marked. Base armour, evasion and energy shield are shown, not counted. The Dashboard's Latest Item Analysis now shows the build verdict (Better, Mixed, Worse) next to the price verdict, for weapons and armour alike. It is kept in this browser only. This finishes P10 (Item versus build). Nothing new is fetched. New: app\src\DefenceVsCard.tsx, app\src\versusCard.test.ts. Edits: app\src\itemVsView.ts, app\src\itemVsView.test.ts, app\src\ItemVsCard.tsx, app\src\LastItem.tsx, app\src\styles.css, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.24] - 2026-12-10

### Added
- Versus your build card in the Item Analyzer for weapons. Paste a weapon and read it: a card under the result compares it with the weapon your main skill uses (from your imported character) by the Offence tab's weapon rules. It shows a plain verdict (Better, Mixed, Worse or Can't tell, with a reason), five tiles (Total DPS, Physical DPS, Elemental DPS, attacks a second and critical hit chance, each with the old value and the change), the skills and lines you would lose and gain (your main skill is marked, lines the app cannot work out say so), Show the maths, and what is not counted (passive tree, other gear, supports, the enemy). Without an imported character it asks you to import one. Armour and jewellery follow in the next update. Nothing new is fetched. New: app\src\itemVsView.ts, app\src\ItemVsCard.tsx, app\src\itemVsView.test.ts. Edits: app\src\ItemView.tsx, app\src\AppShell.tsx, app\src\styles.css, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.23] - 2026-12-10

### Added
- Behind the scenes for the coming Versus your build card: the app can now work out a pasted armour piece, belt, ring or amulet against the item you wear in that slot. It adds the difference in resistances, life, mana and energy shield (and damage taken as lines) to your imported defence numbers and runs the defence engine before and after: resistances and over-cap, the biggest hit you survive for each damage type with the weakest marked, the lines you lose and gain, and a plain verdict (Better, Mixed, Worse, Can't tell, with a reason). Percent bonuses, the item's base armour, evasion and energy shield, your passive tree and the rest of your gear are not counted, and the card will say so. It needs the worn items saved by the 0.21.22 import. Nothing is shown on screen yet and nothing new is fetched. New: app\src\itemVsDefence.ts, app\src\itemVsDefence.test.ts. Edits: AGENTS.md, README.md, CHANGELOG.md.

## [0.21.22] - 2026-12-10

### Added
- Character import: the app now also saves the items your build wears, for the coming Versus your build card. For each item in the build's active item set (both weapon sets, flasks, charms and jewels in allocated sockets) it keeps the slot, name, base, rarity, quality, item level, Armour, Evasion, Energy Shield and Runic Ward as Path of Building 2 worked them out, the socketed rune names and the item's lines (implicit, explicit, rune and so on). Text and numbers only, never the code, and nothing is shown on screen yet. A character imported before this version has no saved items: import it again once. New: app\src\gear.ts, app\src\gear.test.ts. Edits: pobImport.ts, AGENTS.md, README.md, CHANGELOG.md.

## [0.21.21] - 2026-12-10

### Added
- Behind the scenes for the coming Versus your build card: the app can now work out a pasted weapon against the weapon in your imported build. It uses the Offence tab's weapon rules, so the numbers can be compared, and gives damage a second, attacks a second, critical hit chance, the skills and lines you would lose or gain, a two-handed or one-handed note and a plain verdict (Better, Mixed, Worse, Can't tell, with a reason when something is missing). A skill that only comes with your weapon, such as Harbinger of Madness, is named as lost and never given a DPS. Nothing is shown on screen yet and nothing new is fetched. New: app\src\itemStats.ts, app\src\itemVsBuild.ts, app\src\itemVsBuild.test.ts. Edits: AGENTS.md, README.md, CHANGELOG.md.

## [0.21.20] - 2026-12-10

### Added
- Offence tab: a Skills from items card. It lists each enabled skill your build gets from an item or from the game (Harbinger of Madness, Soaring Midnight, Raise Shield, your default attack), with its level, the item it comes from, and a plain sentence about what it does. The numbers (base hit, multiplier, cooldown, critical hit chance, conversion, piercing) are read from Path of Building 2's skill data at the skill's level, so they follow the patch. No damage per second is shown for them, and the card says which are not worked out yet. A skill the game data does not have yet says so.

## [0.21.19] - 2026-12-10

### Added
- Game data: the update now also saves the skills that items grant (such as Harbinger of Madness, Soaring Midnight and Raise Shield) from Path of Building 2's skill files, in the same skills.json as a new list. For each it keeps the kind of skill (worked out from its skill types), attack time, multiplier, cooldown and crit chance per level, and the numbers the file gives for damage, conversion and piercing. Nothing is typed by hand and nothing is tied to a patch. An older skills.json still loads and is read again once. The Offence tab will show them in the next step.

## [0.21.18] - 2026-12-10

### Added
- Build Planner: a Gear notes in the file card after The .build file. It lists the ten usual inventory slots and shows, as plain text, what the note on each slot will say in the game (the skills an item grants, with their supports). You can add your own note to any slot: it is kept in this browser and written into the .build file on its own line at the end of that slot's note. The description in the file is shown too, with its Also uses line. Your notes count includes the slot notes, and Start again from my character asks before dropping them.

## [0.21.17] - 2026-12-10

### Added
- The exported .build file now names what your items give you. The description ends with a short "Also uses:" line for skills that are not gems (item skills such as Harbinger of Madness from Sadist's Mercy, and default attacks such as Mace Strike), and each slot that grants a skill gets a note, shown when you hover that slot in the game's Build Planner, with the skill and its supports. The item's rarity is read at import so a single unique item is named in the file. Import your character again once, then press Start again from my character, to get them.

## [0.21.16] - 2026-12-10

### Added
- Build Planner: Import .build. Pick a .build file (read in your browser, nothing is uploaded) and it becomes your plan. Passive ids this tree does not know are kept and listed, and level stages, weapon sets and gear hints are named as not kept. Show the file lists the first lines of the real file. The page says when the tree has moved on since the plan was made, and warns if this browser will not save the plan.
- Dashboard: the Your Builds card shows your saved plan and opens the Build Planner.

### Fixed
- The Passive Tree Optimizer card no longer says it arrives with the passive tree viewer, which is already here.

## [0.21.15] - 2026-12-10

### Added
- Build Planner page: the Build Planner item in the sidebar is now a real page. Make a plan from your imported character: passives (ascendancy, keystones, notables, jewel sockets) and gem skills with supports. A note on any passive or skill becomes its hover text in the game's own Build Planner. Press Export .build, move the file into Documents\My Games\Path of Exile 2\BuildPlanner and open it in the game. Item and default skills show greyed as not in the file. One plan is kept in this browser. Needs the data from 0.21.14 (run node scripts\fetch-game-data.mjs once and import your character again if the page says so).

## [0.21.14] - 2026-12-10

### Added
- Build Planner data, not on screen yet: new app/src/buildFileLib.ts makes a plan from your imported character (every allocated passive with its game id, the attribute you picked as a hover note, and your gem skills with their supports; skills that an item or the game gives you are listed as not in the file) and writes it as a .build file in the shape GGG documents for the game's Build Planner, with notes as hover text. It can also read a .build file back, listing passive ids the tree does not know and the parts it cannot keep yet (level stages, weapon sets, gear hints). The saved passive tree now keeps each node's game id, and the character import keeps gem ids. To get both, run node scripts\fetch-game-data.mjs in the app folder once (the site refreshes by itself every hour) and import your character again. The Build Planner page comes in the next step.

## [0.21.13] - 2026-12-10

### Added
- Other skills on the Offence tab: when Path of Building exported 0 DPS for the main skill (a triggered skill such as Harbinger of Madness, for example), the main skill card now offers the damaging weapon attacks of your build, such as Forge Hammer. Picking one shows its numbers worked out from the skill data and your weapon: the average hit (the skill's damage multiplier at its gem level times your weapon's hit), uses a second (your attack speed changed by the skill, held back by its cooldown), and DPS, with Show the maths and a button back to Path of Building's main skill. These numbers count the skill and the weapon only, not supports, the passive tree, gear bonuses, critical hits or the enemy, and they are marked Unverified. Run node scripts\fetch-game-data.mjs once to get the skill data.

## [0.21.12] - 2026-12-10

### Added
- Skill data for the DPS engine, not on screen yet: the game data import now also saves the weapon attack skills from Path of Building 2's open skill files as data/game/skills.json (the damage multiplier for every gem level, attack speed change, cooldown, stored uses and the weapon types each skill needs, for example Forge Hammer with a mace). The files are read only when the data is updated, never while a page runs, and the update is skipped when Path of Building has no newer change to them. A list with no skills, or more than 20% fewer than the saved one, is refused and the last good copy kept. The site's copy refreshes by itself every hour; to refresh your own copy, run node scripts\fetch-game-data.mjs in the app folder. The Offence tab will use it in the next step.

## [0.21.11] - 2026-12-10

### Added
- Passive tree page, search and reading help: typing 2 letters or more now lists the first 8 matches under the search box (filled dot: allocated; with the kind of node in words), and clicking one zooms to it and shows its card. A "Mine only" box limits the search to your allocated nodes. A new "Your tree in words" drawer under the map lists the ascendancy nodes, keystones, notables and jewel sockets you took, plus your attribute counts, each a button that zooms to it. The map takes keyboard focus: arrow keys move, + and - zoom, 0 shows My tree and Esc closes the card. On phones the map draws a lighter picture (no faint connections or names) while a finger is moving it, then the full picture returns a moment after you stop.

## [0.21.10] - 2026-12-10

### Added
- Passive tree page: Passive Tree in the sidebar now shows your imported character's passive tree on a full map, opening on "My tree". Search node names and stats (2 letters or more; matches get a cyan ring and Enter jumps to the first), zoom in and out, and jump to My tree, Whole tree or Zoom to my path. Hover or tap a node to read it (a card at the bottom on phones); jewel sockets say used or empty. Your ascendancy sits in the centre circle over the bg-05 picture. A warning shows when the build was made for another tree version, with a list of nodes not on this tree. The page loads only when opened, and the footer shows "Passive tree art (c) Grinding Gear Games" there.

## [0.21.9] - 2026-12-10

### Added
- Passive tree drawing, not on screen yet: new app/src/tree/treeDraw.ts draws the tree on a canvas: the app's own bg-05 picture in the centre circle as a centred cover fit, the ornate ring, the connections with your path in gold, GGG's node frames and icons at 1.3 times size (unallocated nodes use GGG's disabled icons), dots when zoomed far out, search and selection rings, and names without overlaps. The pictures load from our own site and are cached until the tree changes. New app/src/tree/TreeMap.tsx is the map: drag to move, wheel or pinch to zoom, click or tap a node to pick it, hover to read it. Phones draw at most 2 pixels per screen pixel. The Passive tree page comes in P08d2.

## [0.21.8] - 2026-12-10

### Added
- Passive tree engine, not on screen yet: new app/src/tree/treeLib.ts holds the logic for the Passive tree page. It joins the tree data with the imported character (only the character's own ascendancy is shown, moved into the centre circle), finds the views for "My tree", "Whole tree" and "Zoom to my path", zooms, searches node names and stats, picks the node under a click, plans the names to print without overlaps, and works out each node's sprite (1.3 times the tree's own size; allocated nodes use the normal icons, every other node GGG's disabled icons). The centre circle will show the app's own bg-05 picture as a centred cover fit, slightly darkened and faded into the ring. Phones will draw at most 2 pixels per screen pixel. Nothing is drawn yet: the map screen comes in P08d.

## [0.21.7] - 2026-12-10

### Added
- Passive tree art, not on screen yet: a new build step (app/scripts/fetch-tree-art.mjs, also run by the hourly deploy after the game data step) downloads GGG's official passive tree sprite sheets and builds data/game/tree/icons.webp, icons-off.webp, frames.webp and circle.webp (about 690 kB in all) plus art.json. The files are not committed to git and are served only from our own site. The step skips the download when the tree export has not changed, keeps the last good files if anything fails, and checks each file's size. The centre of the tree will use the existing art background, so there is no new centre art. The "Passive tree art (c) Grinding Gear Games" credit and the not-affiliated notice stay. sharp (an image library) is added as a build-time dev dependency only; nothing new runs inside the app. New app/src/treeArtLib.ts and treeArtLib.test.ts. The Passive tree page itself comes in the next P08 steps.

## [0.21.6] - 2026-12-10

### Added
- Passive tree data, not on screen yet: the game data import now also saves the passive tree from GGG's official export as data/game/tree.json (nodes, connections, classes, icon and frame rectangles, and the tree patch from the export's commit message). A tree with more than 20% fewer nodes than the saved one is refused and the last good copy kept. A character imported from Path of Building 2 now keeps its allocated passive nodes, class, ascendancy, attribute choices and jewel sockets (node ids only, never the code). The Passive tree page itself comes in the next P08 steps.

## [0.21.5] - 2026-12-10

### Changed
- Art backgrounds: the twelve pictures are replaced by fourteen new Path of Exile 2 artworks. Each one is shown whole and centred, never cropped and never zoomed in or scaled up; a dark, blurred copy of the same picture fills the bars around it on screens with a different shape. The dark layer that keeps text easy to read (WCAG AA) is unchanged.
- Each sidebar panel has a new picture, the Dashboard has the red palace in the desert, and four pictures are spares that only show in timer or shuffle mode, or when picked. The Settings thumbnails show the whole picture too.
- If you had saved one fixed picture in Settings, picture numbers 1 to 12 now show the new artwork under the same number.

## [0.21.4] - 2026-12-10

### Added
- Offence tab on the Character page, next to Defence: the main skill's damage from Path of Building (or why it was not worked out), your weapon's own DPS with the maths, every skill in the build with its supports, and what the app does not work out yet. On a phone the supports show under each skill name.

### Fixed
- Dashboard: Not worked out in the Damage row no longer wraps onto three lines; it sits on the right like the other values.

## [0.21.3] - 2026-12-10

### Added
- Offence numbers ready for the Offence tab, which comes next: Path of Building's main-skill numbers with a maths check, the weapon's own DPS worked out from its lines and base, and plain reasons instead of 0 where a number cannot be worked out. The Dashboard's Damage row now says "Not worked out" where Path of Building exported 0 DPS (for example Harbinger of Madness) instead of showing 0.

## [0.21.2] - 2026-12-10

### Added
- Weapon bases in the game data, not on screen yet: the game data import now keeps each weapon's base numbers (physical damage range, attack time, critical chance, range) for the DPS engine. The site's copy refreshes by itself every hour; to refresh your own copy, run node scripts\fetch-game-data.mjs in the app folder. A weapon name that two bases share with different numbers is left out, never guessed.

## [0.21.1] - 2026-12-10

### Added
- Weapon maths in the DPS engine, not on screen yet: from a weapon's own lines, its quality and its base numbers, the engine works out the damage range, attacks a second, critical chance and the weapon's own tooltip DPS the way Path of Building does. Six new community-tested rules in both rule packs, sources pinned to one Path of Building commit. The import now also keeps the off hand item, for dual wield. Nothing is shown yet. Import your build again to pick up the off hand.

## [0.21.0] - 2026-12-09

### Added
- The character import now keeps what the coming DPS engine needs: the skill groups (active gem, level, supports, weapon sets, main skill), the main hand weapon's lines, and the offence numbers Path of Building worked out for the main skill (zeros included). Text and numbers only, never the code. Import your build again to pick them up. Nothing on screen changes yet.

## [0.20.1] - 2026-12-09

### Added
- Recovery card on the Defence tab, above "Not worked out yet": Life regeneration, Energy Shield recharge (base rate; recharge speed mods are not read), Runic Ward regeneration, Recoup (only when an item has the line), three tiles and a maths fold-out. Its badge says Community-tested. The trace shows a Recoup row for a hit. Import your build again to see Recoup.

### Changed
- Bleed, Poison and Ignite now show the figure after Life regeneration, with the whole-duration figure in small text; Ignite says the shield takes it first. The columns are narrower so the How sure badge is not cut off, and "Not worked out yet" now lists only what is still not read.

## [0.20.0] - 2026-12-09

### Added
- Recovery over time in the defence engine, not on screen yet: Life regeneration from Path of Building, Energy Shield recharge (12.5% a second after 4 s; more loss restarts the delay) and Recoup as Life from item lines such as "20% of Damage taken Recouped as Life" (8 s, hits only). Bleed, Poison and Ignite can take Life regeneration off; the Defence tab switches that on in the next step. Import your build again to keep the Recoup line. New rules recovery.life_regen and recoup.default in both packs, from Path of Building 2 at commit 0ed218c (PoEDB is a reference only).

### Fixed
- Bleed, Poison and Ignite now scale every damage type to the whole duration, so with damage taken as the Ignite Energy Shield left is right (rolow: 1,033 now 1,042).

## [0.19.1] - 2026-12-09

### Changed
- The Defence tab and the Dashboard Defence check now use the item lines from D5a: Armour also counts against the damage types they name, and damage taken as moves part of a hit to another type. The Armour and max hit cards list what was read. Passive tree mods are not read yet; a build saved before 0.19.0 needs importing again.

## [0.19.0] - 2026-12-09

### Added
- The character import now keeps the item lines that change how a hit lands: "X% of Armour also applies to ..." and "X% of ... Damage taken as ...", from the worn items, the weapon set Path of Building calculates with, and jewels in allocated sockets (text only, never the code). Import your build again to pick them up. Nothing on screen changes yet.

## [0.18.2] - 2026-12-09

### Added
- Defence tab on the Character page (next to Stats & import): pick the rules (1.0 or 0.5 early access), the hit type and size, and the monster level (1 to 85, starts at your level; its accuracy comes from Path of Building's table) or type an accuracy to override it. Shows the biggest hit you survive per type next to Path of Building's, pools, Armour, resistances, evade, deflect and block, Bleed, Poison and Ignite, and every layer of one hit, each with how sure it is.
- Defence check card on the Dashboard: the biggest hit of each type you survive, the weakest marked, and a button to the Defence tab.

## [0.18.1] - 2026-12-09

### Added
- Cards for the coming Defence tab (no new screens yet): biggest hit you survive with the Path of Building number next to it, pools, Armour and its curve, resistances, evade, deflect and block, Bleed, Poison and Ignite, what is not worked out yet, and the layer-by-layer trace, each with its how-sure badge.

## [0.18.0] - 2026-12-09

### Added
- Building blocks for the coming Defence tab (no new screens yet): number and percent wording, bar widths, the Armour curve, monster levels 1 to 85, a typed accuracy, the remembered choices (rules pack 1.0 or 0.5, hit type and size, monster level), and the Defence styles in the PoE2 look.

## [0.17.1] - 2026-12-09

### Added
- Defence view model (no new screens yet): everything the coming Defence tab shows is now worked out in one place from the imported character, the chosen rule pack and an example hit: pools, biggest hit you survive per damage type next to Path of Building's, resistances, Armour and extra reduction, evade, deflect and block, worst case against expected damage, Bleed, Poison and Ignite, and a layer-by-layer trace with how sure each rule is.

## [0.17.0] - 2026-12-09

### Added
- Defence rule packs can now be loaded by the app (no new screens yet): the app reads data/mechanics/index.json and the packs it lists, fresh from the network each time, the way the item data is read.
- Monster accuracy by monster level, taken from Path of Building 2's own table (levels 1 to 100) and marked as derived from Path of Building. A typed accuracy still wins over the level.

## [0.16.1] - 2026-12-09

### Added
- Defence avoidance and damage over time (no new screens yet): chance to Evade and Deflect against a monster's accuracy, Block, and the worst case next to the expected damage. Bleeding, Poison and Ignite after a hit, with their rate and duration from the rule pack (Bleeding on you lasts 5 seconds and is not increased by moving; aggravated Bleeding does double). Poison and Ignite rates are marked unverified until a second source confirms them.

## [0.16.0] - 2026-12-09

### Added
- Defence pools and maximum hit (no new screens yet): damage goes to Energy Shield first (chaos does double damage to it, Bleeding and Poison skip it), then Life down to 1, then Runic Ward, then the last point of Life. The engine also finds the biggest hit of each damage type you can survive.
- Extra physical damage reduction is now worked out as Path of Building's total minus what Armour alone gives (never below 0), and the trace says it was derived from Path of Building's total.

## [0.15.0] - 2026-12-09

### Added
- Defence hit core (no new screens yet): the engine works out how much of a hit you take, per damage type, after damage taken as, Armour, extra physical damage reduction (capped at 90%, minus enemy Overwhelm), resistances (Exposure, floor, cap and Penetration) and damage-taken modifiers such as Shock and Withered. Every layer is written down with the rules it used and how sure they are. When Path of Building does not show a maximum resistance, 75% is assumed and the result says so.

## [0.14.3] - 2026-12-09

### Added
- Defence rule pack for 0.5 Early Access (data/mechanics/poe2-0.5-ea.json): the same rules as the 1.0.0 pack with the old numbers, plus the historical Armour rule from patch 0.1.0, so each 1.0 change can be compared and old results reproduced. This completes the defence foundations (D0).

## [0.14.2] - 2026-12-09

### Added
- Defence rule pack for patch 1.0.0 (data/mechanics/poe2-1.0.0.json): every defence rule the engine will use, each with its sources and confidence. Where 1.0 changed a number that Path of Building 2 has not caught up with yet (Bleed 30% per second and 8 s on monsters, Poison 4 s, Ignite 5 s, Exposure -30%, Armour Break 15 s, Impale limit 20, Withered), the pack uses the 1.0 number and notes the old one.

## [0.14.1] - 2026-12-09

### Added
- Character import keeps the defence numbers Path of Building 2 calculated (Life, Energy Shield, Ward, Armour, physical damage reduction, Evasion, Deflection, Block, resistances, EHP and the biggest hit of each damage type you can survive) and the options ticked in its Configuration tab, ready for the defence engine. Three real builds are stored as test data (numbers only, never the build codes).

## [0.14.0] - 2026-12-09

### Added
- Defence engine groundwork (no new screens yet): the app can now check a mechanics pack, a data file that holds the game's defence rules for one patch. Every rule says which patches it covers, where it comes from, and whether it is confirmed, community-tested or unverified. A result is only as sure as the least sure rule it used.

## [0.13.2] - 2026-12-09

### Fixed
- Build Health card on the Dashboard: each label (Damage, Survivability, Clear Speed, Bossing) stays on one line, and its value stays on the same row at the right, also when the card is narrow.

## [0.13.1] - 2026-12-09

### Added
- The PoE2 look, in CSS only (nothing is copied from the game): cards are dark stone with a thin bronze frame and gold corner flourishes, the sidebar glows gold on the active item, buttons are dark with a gold edge and a gold glow on hover, and headings use the Cormorant Garamond font (the sidebar uses Cinzel). Both fonts are free under the SIL Open Font License, are kept in data/fonts and load from this site only.

### Changed
- The active tab and the chosen strength button in Settings turn gold instead of purple.

## [0.13.0] - 2026-12-09

### Added
- Art backgrounds: twelve Path of Exile 2 artworks sit behind the app under a dark layer, one for each sidebar panel, and the picture cross-fades (600 ms) when you change panel. Cards, tables and the footer keep a dark panel under their text so it stays easy to read (WCAG AA). The credit line shows in the footer and in Settings. The pictures live in the data/art folder.
- Settings, Background art card: Art backgrounds on or off; how strong the art shows (Subtle, Normal or Bold); when the picture changes (when you change panel, on a timer of 30 seconds, 1 minute or 5 minutes, or one fixed picture picked from thumbnails); Shuffle; and a Next picture button. All of it is saved in this browser.

### Changed
- The Dashboard's two spare pictures only show in timer or shuffle mode, or when you pick one.
- The service worker does not precache the pictures. Each one is cached the first time it shows.

## [0.12.0] - 2026-12-09

### Added
- Item Analyzer: a unique that the patch notes list as reworked (48 for patch 1.0.0, 4 of them renamed) gets an amber note above the advice. It matches the old or the new name. The list is the data file patch/reworked-uniques.json, with its own patch number and source.
- Character import saves the passive tree version (and the build target version) from the Path of Building 2 code. A build older than the game's current patch (major.minor) gets an amber bar on Dashboard and Character. A build imported before this update only gets a grey line on Character that asks to import it again.

### Changed
- Settings, Data and updates: on the live site or the installed app the "How to update the app" steps are replaced by one line, "Updates install automatically". Local runs keep the steps.
- The service worker no longer caches /patch/ files.

## [0.11.2] - 2026-12-09

### Added
- Game-data guard: the item-base import keeps bases that exist only on uniques. The hourly job refuses a new export with more than 20% fewer bases, or an older patch, and keeps the last good copy.
- The notice at the bottom of every page is amber (was red) when the item data is older than the game, explains that the item data source has not published the new patch yet, and says when a new export was refused.
- Item Analyzer: when a base is not in the item data and the item data is older than the game, a note says the base may be new.
- App icon: Jerry's icon as the favicon, the apple touch icon and the install icons, plus a web app manifest, so the browser can offer to install the app.

## [0.11.1] - 2026-12-09

### Added
- Settings has a Data and updates card: price source, league, age, the built-in copy, Get latest prices, Use the prices built into this app, a row per price list (updated, kept an older copy, or not updated), the app version against the published one, the update.cmd steps and the poe.ninja credit.
- The Dashboard shows an amber bar with a Get latest prices button, and a chip on the Market Intelligence card, while the oldest price list is more than 3 hours old. If GitHub's copy is old too, it points to the Actions page.

## [0.11.0] - 2026-12-09

### Added
- Market Intel has a Get latest prices button: it downloads the newest prices from the GitHub site, checks them and keeps them on this PC. Nothing changes unless every list arrives and passes the check. A new league is accepted and named.
- A status line with the league, where the prices come from and their age, progress while downloading and plain messages when it fails.
- Prices count as stale after 3 hours, measured from the oldest list, which is named. The unique-item lists show as not updated with the reason, and Market Intel shows a greyed Uniques tab.
- poe.ninja is credited with a link. Market Intel, its status and the item check reload by themselves when new prices are saved.

## [0.10.0] - 2026-12-09

### Added
- Price sync engine (no buttons yet): downloaded prices are kept in the browser (IndexedDB); the newer of them and the built-in copy is used by Market Intel and the item check. A sync is all or nothing and accepts a league change.
- index.json has a fetchedAt per list; the price age is the oldest usable list's.

### Fixed
- A list that keeps failing looked fresh (its kept copy carried the new index time).
- A list poe.ninja returns empty (today all 9 unique-item lists) is no longer marked ok.

## [0.9.2] - 2026-12-09

### Fixed
- League choice now scores every league instead of taking the first one that is not Standard or Hardcore: hardcore, HC (also at the end of a name), SSF, solo, self-found and Ruthless copies are never chosen, an Early Access or event league loses to a normal challenge league, and Standard is used when nothing else fits. The reason is saved in prices\index.json (leagueNote).
- The item check no longer uses fixed 1 and 10 Exalted. Sell and Maybe sell are 10 percent and 1 percent of a Divine, from the saved rates. A missing Divine or Exalted rate gives "Can't judge" instead of treating Divine as Exalted.

### Added
- Price lists with very few prices are marked thin in index.json. While the league is settling, Market Intel says so and the item check shows Check first instead of Sell or Probably skip.
- Tests for league choice and value thresholds, written first and seen failing before the change.

## [0.9.1] - 2026-12-09

### Added
- Repo files for GitHub (repo JR683/POE2APP): .gitignore (keeps node_modules, dist, logs, downloaded data and private .harness files out of git), .gitattributes, and update.cmd (double-click: git pull, npm ci only if package-lock.json changed, then build).
- README: how hosting and updates work, and a credit to poe.ninja for the prices.
- One new test file that guards the repo files, the workflow, update.cmd and the AGENTS.md size.

### Changed
- The hourly deploy workflow now deploys on every push to main (not only on tags), restores the last published prices and game data before fetching so a failed list keeps its last copy, treats a partly failed fetch as a warning, runs the tests on pushes, and has time limits.
- fetch-data.mjs keeps the last copy of a price list that fails to download.
- AGENTS.md trimmed and updated for git and hosting.

## [0.9.0] - 2026-12-09

### Added
- Item Analyzer shows a price and a keep or sell hint with reasons. Uniques, currency and gems are matched by name in the saved poe.ninja prices; rares are scored from tiers and rolls (Ctrl+Alt+C copy). Rares get a link to the official trade site.
- The dashboard card Latest Item Analysis shows the last item analyzed, kept in this browser only.
- One new test file.

## [0.8.0] - 2026-12-08

### Added
- Item Analyzer page: paste item text from the game (Ctrl+C, or Ctrl+Alt+C for tiers) and the app reads rarity, class, base, item level, requirements, sockets, properties, runes, implicit and explicit modifiers.
- With the Ctrl+Alt+C copy it also shows prefix or suffix, modifier name, tier, tags and how high each roll is in its range. A plain copy works too, without tiers.
- The text is read in this browser only. The app never reads the clipboard or the game by itself. Price and keep or sell advice come in a later step.
- Five sidebar icons that P28 turned into wrong characters are back to their \u escapes.
- One new test file.

## [0.7.0] - 2026-12-08

### Added
- Character import: paste a Path of Building 2 code on the Character page. It is unpacked in the browser with built-in decompression; nothing is sent anywhere and no package is added.
- The dashboard hero card and Character Overview show the imported class, level, ascendancy, life, mana, spirit, damage, defences and resistances. Missing stats show --.
- Until a character is imported the hero card says "Import your character", with a button to the import page.
- The character is kept in this browser only, with a Forget button. Web links and Path of Exile 1 codes are refused.
- One new test file.

## [0.6.0] - 2026-12-08

### Added
- Dashboard look after Jerry's mockup: dark navy background with purple accents, a left sidebar with the mockup's ten sections, and Dashboard as the first page.
- Dashboard cards in the mockup's order. Cards that are not built yet are placeholders, and the hero card shows "Import your character" until a character is imported.
- Our own POE2APP wordmark. No official logo, game fonts or GGG art.
- Item card styled like an in-game tooltip, with the rarity colours (normal, magic, rare, unique, gem, currency), ready for later pastes.
- One new test file.

## [0.5.0] - 2026-12-08

### Added
- Game data import: a script (app\scripts\fetch-game-data.mjs) saves 1,828 released item bases from the RePoE PoE2 export under data\game, stamped with the export's patch.
- The live game patch is read from the ExileData current-patch list, never hardcoded, and saved beside the data.
- A notice at the top of the app says which patch the item data is from and warns when it is older than the current game patch.
- The hourly deploy workflow also refreshes the game data; if that fails, the last saved copy stays.
- One new test file.

## [0.4.0] - 2026-12-08

### Added
- The Prices tab now shows market tables for currency, gems, runes and cores, and unique items, read from the saved price files.
- Search by name, sort by price, change, volume or name, and show prices in Divine, Exalted, Chaos or the best fit.
- A small seven-point trend line with the change percent, and a "Few trades" warning when listings or volume are low.
- The lists are built from the saved prices, so new items and new price lists appear on their own after each hourly update.
- One new test file for the market helpers.

## [0.3.0] - 2026-12-08

### Added
- Price data pipeline: a script (app\scripts\fetch-data.mjs) saves poe.ninja currency and unique item prices as JSON under data\prices, once an hour at most.
- The Prices tab shows the league of the saved prices, when they were updated and how fresh they are.
- The GitHub deploy workflow (.github\workflows\deploy.yml) now also runs every hour: it saves fresh prices and redeploys the app. 
- One new test file.

## [0.2.0] - 2026-12-08

### Added
- Update notice: the app checks version.json every ten minutes and when you return to the tab, and shows a Reload button when a newer version is live.
- Build step that writes version.json and a small service worker (sw.js) so the app opens offline after the first visit.
- Release helper (app\scripts\release.mjs) that rolls these entries under a new version, bumps package.json and adds a BUILD-LOG row.
- GitHub Pages deploy workflow (.github\workflows\deploy.yml), used only when Jerry pushes a version tag.
- One new test file for the update check.

## [0.1.0] - 2026-12-08

### Added
- App skeleton in app: Vite, React and TypeScript web app with five tabs (Prices, Item check, Builds, Tree, What's new) and a footer with the version and the not-affiliated notice.
- What's new view that reads this changelog and shows the running version.
- One test for the changelog reader.
- Project folder, AGENTS.md project map, PLAN.md, starter skills and data/rules maps.

## [0.0.0] - 2026-12-08

### Added
- Project created. No release yet.