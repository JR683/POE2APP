# Build log

One row per build or release, newest at the bottom. Add a row every time a build is run for a release (skill: release-cut does this). The CHANGELOG says what changed for people; this log says what was built and whether it worked.

Columns: version, date (America/New_York), what changed (one line), build command, result (PASS or FAIL with the key number or error), who ran it.

| Version | Date | What changed | Build command | Result | Run by |
|---|---|---|---|---|---|
| 0.0.0 | 2026-12-08 | Project folder and plan created; no build yet | n/a | n/a | Charlie |
| 0.1.0 | 2026-12-08 | App skeleton: tabs, What's new view, version 0.1.0 | npm run build | PASS: build ok, js 222 kB, 2 tests pass | Harness |
| 0.2.0 | 2026-12-08 | Update notice: the app checks version.json every ten minutes and when you ret... | npm run build | PASS: build ok, js 224 kB, 6 new tests pass | Harness |
| 0.3.0 | 2026-12-08 | Price data pipeline: a script (app\scripts\fetch-data.mjs) saves poe.ninja cu... | npm run build | PASS: build ok, js 228 kB, 7 new tests pass | Harness |
| 0.4.0 | 2026-12-08 | The Prices tab now shows market tables for currency, gems, runes and cores, a... | npm run build | PASS: build ok, js 235 kB, 9 new tests pass | Harness |
| 0.5.0 | 2026-12-08 | Game data import: a script (app\scripts\fetch-game-data.mjs) saves 1,828 rele... | npm run build | PASS: build ok, js 237 kB, 5 new tests pass | Harness |
| 0.6.0 | 2026-12-08 | Dashboard look after Jerry's mockup: dark navy background with purple accents... | npm run build | PASS: build ok, js 242 kB, 3 new tests pass | Harness |
| 0.7.0 | 2026-12-08 | Character import: paste a Path of Building 2 code on the Character page. It i... | npm run build | PASS: build ok, js 251 kB, 6 new tests pass | Harness |
| 0.8.0 | 2026-12-08 | Item Analyzer page: paste item text from the game (Ctrl+C, or Ctrl+Alt+C for ... | npm run build | PASS: build ok, js 261 kB, 5 new tests pass | Harness |
| 0.9.0 | 2026-12-09 | Item Analyzer shows a price and a keep or sell hint with reasons. Uniques, cu... | npm run build | PASS: build ok, js 269 kB, 6 new tests pass | Harness |
| 0.9.1 | 2026-12-09 | Repo files for GitHub (repo JR683/POE2APP): .gitignore (keeps node_modules, d... | npm run build | PASS: build ok, js 269 kB, 7 new tests pass | Harness |
| 0.9.2 | 2026-12-09 | League choice now scores every league instead of taking the first one that is... | npm run build | PASS: build ok, js 271 kB, 2 new test files pass | Harness |
| 0.10.0 | 2026-12-09 | Price sync engine (no buttons yet): downloaded prices are kept in the browser... | npm run build | PASS: build ok, js 276 kB, 2 new test files pass | Harness |
| 0.11.0 | 2026-12-09 | Market Intel has a Get latest prices button: it downloads the newest prices f... | npm run build | PASS: build ok, js 282 kB, 1 new and 1 extended test file pass | Harness |
| 0.11.1 | 2026-12-09 | Settings has a Data and updates card: price source, league, age, the built-in... | npm run build | PASS: build ok, js 289 kB, 1 new test file passes | Harness |
| 0.11.2 | 2026-12-09 | Game-data guard: the item-base import keeps bases that exist only on uniques.... | npm run build | PASS: build ok, js 290 kB, 2 new test files pass | Harness |
| 0.12.0 | 2026-12-09 | Item Analyzer: a unique that the patch notes list as reworked (48 for patch 1... | npm run build | PASS: build ok, js 295 kB, 3 new test files pass | Harness |
| 0.13.0 | 2026-12-09 | Art backgrounds: twelve Path of Exile 2 artworks sit behind the app under a d... | npm run build | PASS: build ok, js 302 kB, 1 new test file passes | Harness |
| 0.13.1 | 2026-12-09 | The PoE2 look, in CSS only (nothing is copied from the game): cards are dark ... | npm run build | PASS: build ok, js 303 kB, 1 new test file passes | Harness |
| 0.13.2 | 2026-12-09 | Build Health card on the Dashboard: each label (Damage, Survivability, Clear ... | npm run build | PASS: build ok, js 303 kB, 1 new test file passes | Harness |
| 0.14.0 | 2026-12-09 | Defence engine groundwork (no new screens yet): the app can now check a mecha... | npm run build | PASS: build ok, js 303 kB, 1 new test file passes | Harness |
| 0.14.1 | 2026-12-09 | Character import keeps the defence numbers Path of Building 2 calculated (Lif... | npm run build | PASS: build ok, js 305 kB, 1 new test file passes | Harness |
| 0.14.2 | 2026-12-09 | Defence rule pack for patch 1.0.0 (data/mechanics/poe2-1.0.0.json): every def... | npm run build | PASS: build ok, js 306 kB, 1 new test file passes | Harness |
| 0.14.3 | 2026-12-09 | Defence rule pack for 0.5 Early Access (data/mechanics/poe2-0.5-ea.json): the... | npm run build | PASS: build ok, js 306 kB, 1 new test file passes | Harness |
| 0.15.0 | 2026-12-09 | Defence hit core (no new screens yet): the engine works out how much of a hit... | npm run build | PASS: build ok, js 306 kB, 1 new test file passes | Harness |
| 0.16.0 | 2026-12-09 | Defence pools and maximum hit (no new screens yet): damage goes to Energy Shi... | npm run build | PASS: build ok, js 307 kB, 1 new test file passes | Harness |
| 0.16.1 | 2026-12-09 | Defence avoidance and damage over time (no new screens yet): chance to Evade ... | npm run build | PASS: build ok, js 308 kB, 1 new test file passes | Harness |
| 0.17.0 | 2026-12-09 | Defence rule packs can now be loaded by the app (no new screens yet): the app... | npm run build | PASS: build ok, js 308 kB, 2 new test files pass | Harness |
| 0.17.1 | 2026-12-09 | Defence view model (no new screens yet): everything the coming Defence tab sh... | npm run build | PASS: build ok, js 309 kB, 1 new test file passes | Harness |
| 0.18.0 | 2026-12-09 | Building blocks for the coming Defence tab (no new screens yet): number and p... | npm run build | PASS: build ok, js 309 kB, 1 new test file passes | Harness |
| 0.18.1 | 2026-12-09 | Cards for the coming Defence tab (no new screens yet): biggest hit you surviv... | npm run build | PASS: build ok, js 309 kB, 1 new test file passes | Harness |
| 0.18.2 | 2026-12-09 | Defence tab on the Character page (next to Stats & import): pick the rules (1... | npm run build | PASS: build ok, js 352 kB, 1 new test file passes | Harness |
| 0.19.0 | 2026-12-09 | The character import now keeps the item lines that change how a hit lands: "X... | npm run build | PASS: build ok, js 355 kB, 1 new test file passes | Harness |
| 0.19.1 | 2026-12-09 | The Defence tab and the Dashboard Defence check now use the item lines from D... | npm run build | PASS: build ok, js 358 kB, 1 new test file passes | Harness |
| 0.20.0 | 2026-12-09 | Recovery over time in the defence engine, not on screen yet: Life regeneratio... | npm run build | PASS: build ok, js 361 kB, 1 new test file passes | Harness |
| 0.20.1 | 2026-12-09 | Recovery card on the Defence tab, above "Not worked out yet": Life regenerati... | npm run build | PASS: build ok, js 367 kB, 1 new test file passes | Harness |
| 0.21.0 | 2026-12-09 | The character import now keeps what the coming DPS engine needs: the skill gr... | npm run build | PASS: build ok, js 372 kB, 1 new test file passes | Harness |
| 0.21.1 | 2026-12-10 | Weapon maths in the DPS engine, not on screen yet: from a weapon's own lines,... | npm run build | PASS: build ok, js 372 kB, 1 new test file passes | Harness |
| 0.21.2 | 2026-12-10 | Weapon bases in the game data, not on screen yet: the game data import now ke... | npm run build | PASS: build ok, js 373 kB, 1 new test file passes | Harness |
| 0.21.3 | 2026-12-10 | Offence numbers ready for the Offence tab, which comes next: Path of Building... | npm run build | PASS: build ok, js 373 kB, 1 new test file passes | Harness |
| 0.21.4 | 2026-12-10 | Offence tab on the Character page, next to Defence: the main skill's damage f... | npm run build | PASS: build ok, js 388 kB, 1 new test file passes | Harness |
| 0.21.5 | 2026-12-10 | Art backgrounds: the twelve pictures are replaced by fourteen new Path of Exi... | npm run build | PASS: build ok, js 389 kB, 1 test file edited, 14 pictures | Harness |
| 0.21.6 | 2026-12-10 | Passive tree data, not on screen yet: the game data import now also saves the... | npm run build | PASS: build ok, js 391 kB, 1 new test file passes | Harness |
| 0.21.7 | 2026-12-10 | Passive tree art, not on screen yet: a new build step (app/scripts/fetch-tree... | npm run build | PASS: build ok, js 392 kB, 1 new test file passes | Harness |
| 0.21.8 | 2026-12-10 | Passive tree engine, not on screen yet: new app/src/tree/treeLib.ts holds the... | npm run build | PASS: build ok, js 393 kB, 1 new test file passes | Harness |
| 0.21.9 | 2026-12-10 | Passive tree drawing, not on screen yet: new app/src/tree/treeDraw.ts draws t... | npm run build | PASS: build ok, js 394 kB, 1 new test file passes | Harness |
| 0.21.10 | 2026-12-10 | Passive tree page: Passive Tree in the sidebar now shows your imported charac... | npm run build | PASS: build ok, js 397 kB, 1 new test file passes | Harness |
| 0.21.11 | 2026-12-10 | Passive tree page, search and reading help: typing 2 letters or more now list... | npm run build | PASS: build ok, js 398 kB, 1 new test file passes | Harness |
| 0.21.12 | 2026-12-10 | Skill data for the DPS engine, not on screen yet: the game data import now al... | npm run build | PASS: build ok, js 399 kB, 1 new test file passes | Harness |
| 0.21.13 | 2026-12-10 | Other skills on the Offence tab: when Path of Building exported 0 DPS for the... | npm run build | PASS: build ok, js 405 kB, 1 new test file passes | Harness |
| 0.21.14 | 2026-12-10 | Build Planner data, not on screen yet: new app/src/buildFileLib.ts makes a pl... | npm run build | PASS: build ok, js 406 kB, 1 new test file passes | Harness |
| 0.21.15 | 2026-12-10 | Build Planner page: the Build Planner item in the sidebar is now a real page.... | npm run build | PASS: build ok, js 408 kB, 1 new test file passes | Harness |
| 0.21.16 | 2026-12-10 | Build Planner: Import .build. Pick a .build file (read in your browser, nothi... | npm run build | PASS: build ok, js 417 kB, 1 new test file passes | Harness |
| 0.21.17 | 2026-12-10 | The exported .build file now names what your items give you. The description ... | npm run build | PASS: build ok, js 419 kB, 1 new test file passes | Harness |
| 0.21.18 | 2026-12-10 | Build Planner: a Gear notes in the file card after The .build file. It lists ... | npm run build | PASS: build ok, js 421 kB, 1 new test file passes | Harness |
| 0.21.19 | 2026-12-10 | Game data: the update now also saves the skills that items grant (such as Har... | npm run build | PASS: build ok, js 422 kB, 1 new test file passes | Harness |
| 0.21.20 | 2026-12-10 | Offence tab: a Skills from items card. It lists each enabled skill your build... | npm run build | PASS: build ok, js 427 kB, 1 new test file passes | Harness |
| 0.21.21 | 2026-12-10 | Behind the scenes for the coming Versus your build card: the app can now work... | npm run build | PASS: build ok, js 428 kB, 1 new test file passes | Harness |
| 0.21.22 | 2026-12-10 | Character import: the app now also saves the items your build wears, for the ... | npm run build | PASS: build ok, js 432 kB, 1 new test file passes | Harness |
| 0.21.23 | 2026-12-10 | Behind the scenes for the coming Versus your build card: the app can now work... | npm run build | PASS: build ok, js 433 kB, 1 new test file passes | Harness |
| 0.21.24 | 2026-12-10 | Versus your build card in the Item Analyzer for weapons. Paste a weapon and r... | npm run build | PASS: build ok, js 446 kB, 1 new test file passes | Harness |
| 0.21.25 | 2026-12-10 | Versus your build card for armour, belts, rings and amulets in the Item Analy... | npm run build | PASS: build ok, js 459 kB, 1 new test file passes | Harness |
| 0.21.26 | 2026-12-10 | Versus your build card fixes. A pasted weapon's damage, speed and crit now co... | npm run build | PASS: build ok, js 464 kB, 1 new test file passes | Harness |
| 0.21.27 | 2026-12-10 | Hidden base damage on weapons. Some weapon bases deal part of their base dama... | npm run build | PASS: build ok, js 465 kB, 1 new test file passes | Harness |
| 0.21.28 | 2026-12-10 | Versus your build card leftovers. Maximum resistance lines (one type, all ele... | npm run build | PASS: build ok, js 468 kB, 1 new test file passes | Harness |
| 0.21.29 | 2026-12-10 | Versus your build card: weapon-set picker and dual wield (approved mockups). ... | npm run build | PASS: build ok, js 473 kB, 1 new test file passes | Harness |
| 0.21.30 | 2026-12-10 | Off hand compare for the Versus your build card (logic only; the card comes i... | npm run build | PASS: build ok, js 479 kB, 1 new test file passes | Harness |
| 0.21.31 | 2026-12-10 | Versus your build card for shields, bucklers, foci and quivers (approved mock... | npm run build | PASS: build ok, js 482 kB, 1 new test file passes | Harness |
| 0.21.32 | 2026-12-10 | Versus your build card for jewels, with a socket picker (approved mockup). A ... | npm run build | PASS: build ok, js 484 kB, 1 new test file passes | Harness |
| 0.21.33 | 2026-12-10 | Build Planner gear notes in the .build file (logic; the card look follows in ... | npm run build | PASS: build ok, js 487 kB, 1 new test file passes | Harness |
| 0.21.34 | 2026-12-10 | Build Planner, Gear notes in the file card: item blocks (approved mockup P12-... | npm run build | PASS: build ok, js 488 kB, 1 new test file passes | Harness |
| 0.21.35 | 2026-12-10 | Item icons, saved once, for Jerry's own PC only (approved mockup P12-markets-... | npm run build | PASS: build ok, js 491 kB, 1 new test file passes | Harness |
| 0.21.36 | 2026-12-10 | Base, family and unique item pictures, for Jerry's own PC only (approved mock... | npm run build | PASS: build ok, js 494 kB, 1 new test file passes | Harness |
| 0.21.37 | 2026-12-10 | Skill and support gem pictures on the Build Planner's Gear notes card, for Je... | npm run build | PASS: build ok, js 496 kB, 1 new test file passes | Harness |
| 0.21.38 | 2026-12-10 | Loot Tracker page, version 0.21.38 (approved mockup LOOT, variant B): a sessi... | npm run build | PASS: build ok, js 498 kB, 2 new test files pass | Harness |
| 0.21.39 | 2026-12-10 | Game Log page, version 0.21.39 (approved mockup GLOG, variant C): a new Game ... | npm run build | PASS: build ok, js 502 kB, 3 new test files pass | Harness |
| 0.21.40 | 2026-12-11 | Supports change damage on the Offence tab, version 0.21.40 (approved mockup O... | npm run build | PASS: build ok, js 526 kB, 2 new test files pass | Harness |
| 0.21.41 | 2026-12-11 | Item and gem pictures now ship in the public site and the installed app (ICON... | npm run build | PASS: build ok, js 528 kB, 1 new test file passes | Harness |
| 0.21.42 | 2026-12-11 | Build Planner skills in the in-game look, with numbers (BPICONS1a, version 0.... | npm run build | PASS: build ok, js 529 kB, 1 new test file passes | Harness |
| 0.21.43 | 2026-12-11 | Build Planner gear notes show the full item inline (BPICONS1b, version 0.21.4... | npm run build | PASS: build ok, js 531 kB, 1 new test file passes | Harness |
| 0.21.44 | 2026-12-11 | Game Log: how to connect a Client.txt the browser will not open (GLOGFIX1, ve... | npm run build | PASS: build ok, js 532 kB, 1 new test file passes | Harness |
| 0.21.45 | 2026-12-11 | Side rail: the gold winged figure now sits at the bottom of the left side rai... | npm run build | PASS: build ok, js 532 kB, 1 new test file passes | Harness |
| 0.21.46 | 2026-12-11 | Passive tree: reads GGG's 1.0.0 passive tree export. 1.0 removed the global l... | npm run build | PASS: build ok, js 534 kB, 1 new test file passes | Harness |
| 0.21.47 | 2026-12-11 | Build Planner: a build made for another tree version than the app's tree data... | npm run build | PASS: build ok, js 535 kB, 1 new test file passes | Harness |
| 0.21.48 | 2026-12-11 | Passive tree and gear feed damage on the Offence tab, version 0.21.48 (approv... | npm run build | PASS: build ok, js 548 kB, 3 new test files pass | Harness |
| 0.21.49 | 2026-12-11 | Import keeps every active gem of a socket group, version 0.21.49: before, onl... | npm run build | PASS: build ok, js 550 kB, 1 new test file passes | Harness |
| 0.21.50 | 2026-12-11 | Version 0.21.50, Jerry's import lines read: flat added damage to attacks is c... | npm run build | PASS: build ok, js 555 kB, 1 new test file passes | Harness |
| 0.21.51 | 2026-12-11 | Version 0.21.51, the Offence tab shows the damage of a weapon attack against ... | npm run build | PASS: build ok, js 593 kB, 4 new test files pass | Harness |
| 0.21.52 | 2026-12-11 | Version 0.21.52, a match against Path of Building is saved on this device, an... | npm run build | PASS: build ok, js 608 kB, 3 new test files pass | Harness |
| 0.21.53 | 2026-12-11 | Version 0.21.53, a new Damage over time card on the Offence tab, after Your o... | npm run build | PASS: build ok, js 619 kB, 2 new test files pass | Harness |
| 0.21.54 | 2026-12-11 | Version 0.21.54, a Show skill dropdown in the header of the Main skill card o... | npm run build | PASS: build ok, js 624 kB, 1 new test files pass | Harness |
| 0.21.55 | 2026-12-11 | Aftershocks from supports and the release of 0.21.55 (HIT5): Aftershock II's ... | npm run build | PASS: build ok, js 636 kB, 1 new test files pass | Harness |
| 0.21.56 | 2026-12-11 | Added Attack Time from 1.0 and the release of 0.21.56 (ATK10): from 1.0 Total... | npm run build | PASS: build ok, js 643 kB, 1 new test files pass | Harness |
| 0.22.0 | 2026-12-12 | Skill & Supports tab (SK2, version stays 0.21.56): the gem browser (Find a ge... | npm run build | PASS: build ok, js 763 kB, changelog, repo tooling and SK2 tests pass | Harness |
| 0.22.1 | 2026-12-12 | Dual wielding and skill attack speed (O8c, version stays 0.22.0): checked aga... | npm run build | PASS: build ok, js 765 kB, changelog, repo tooling and dual wield tests pass | Harness |
| 0.22.2 | 2026-12-12 | What's new page redesign (WN1) and damage conversion and dual wielding text (O8d) | npm run build | PASS: build ok, js 775 kB, changelog, What's new and conversion tests pass | Harness |
| 0.23.0 | 2026-12-12 | Recommendations layout redesign (REC3), Defence ranking card (D7) and passive tree and jewel Stun and Ailment Thresholds (D8) | npm run build | PASS: build ok, js 785 kB, changelog, What's new and defence tests pass | Harness |
| 0.23.1 | 2026-12-12 | Offence top summary card 0 DPS auto-fallback (O9) | npm run build | PASS: build ok, js 789 kB, changelog, What's new and offence tests pass | Harness |
| 0.23.2 | 2026-12-12 | Manual-skill full damage maths (KI1) and Weakest Gear Slots gold headings (REC3b) | npm run build | PASS: build ok, js 790 kB, changelog, What's new, KI1 and REC3b tests pass | Harness |
| 0.23.3 | 2026-12-12 | Class starting stats card from PoB-PoE2 (KI2) and missing 1.0 gem hint (KI3) | npm run build | PASS: build ok, js 796 kB, changelog, What's new, KI2 and KI3 tests pass | Harness |
| 0.23.4 | 2026-12-12 | Path of Building notice and pob-gems wording (GB72) and 1.0 damage supports (SUP10) | npm run build | PASS: build ok, js 799 kB, changelog, What's new, GB72 and SUP10 tests pass | Harness |
| 0.23.5 | 2026-12-14 | Tree and gear penetration and gain as extra (H1-1) and gem levels, added spell damage and skill type lines (H1-2) | npm run build | PASS: build ok, js 802 kB, changelog, What's new, H1-1 and H1-2 tests pass | Harness |
| 0.23.6 | 2026-12-14 | Crit supports on the attack card (H2-1) and critical hits for spells with the crit tree lines (H2-2) | npm run build | PASS: build ok, js 805 kB, changelog, What's new, H2-1 and H2-2 tests pass | Harness |
| 0.23.7 | 2026-12-14 | Evade and block by hit type from Path of Building on the Defence tab (H5) | npm run build | PASS: build ok, js 808 kB, changelog, What's new, H5 tests pass | Harness |
| 0.23.8 | 2026-12-14 | Attack hit chance from Accuracy against enemy Evasion (H4) | npm run build | PASS: build ok, js 811 kB, changelog, What's new, H4 tests pass | Harness |
| 0.23.9 | 2026-12-14 | Added attack time of attack skills from the Path of Building gem data (AT1) | npm run build | PASS: build ok, js 812 kB, changelog, What's new, AT1 tests pass | Harness |
| 0.23.10 | 2026-12-14 | Weapons on the Gear notes card, with an Add my weapons button for older plans (H9) | npm run build | PASS: build ok, js 813 kB, changelog, What's new, H9 tests pass | Harness |
| 0.23.11 | 2026-12-14 | Passive tree defence lines on the Defence tab and a Max hit score in the Node Advisor (H6) | npm run build | PASS: build ok, js 815 kB, changelog, What's new, H6 tests pass | Harness |
| 0.23.12 | 2026-12-14 | Deploy checks: no hidden failures, tests on every deploy, the hourly one too (M2) | npm run build | PASS: build ok, js 815 kB, changelog, What's new, M2 tests pass | Harness |
| 0.23.13 | 2026-12-14 | Weakest Gear Slots covers weapons, flasks, charms and jewels and skips uniques (H7) | npm run build | PASS: build ok, js 818 kB, changelog, What's new, H7 tests pass | Harness |
