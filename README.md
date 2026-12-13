# POE2APP

A Path of Exile 2 companion app for Jerry: market prices, paste-an-item check, passive tree viewer, build planner with .build export, and an explainable advisor.

Click-to-run: it is a web app (PWA), so there is nothing to download. It is not affiliated with or endorsed by Grinding Gear Games in any way.

## Where things are
- PLAN.md: the full plan, milestones, release checklist, paste roadmap.
- AGENTS.md: the project map the Harness model reads first.
- CHANGELOG.md: what changed in each version. BUILD-LOG.md: each build and its result.
- app/: the web app (created by paste P01). data/: saved price and game data (created by P03 and P05).
- .harness/: Harness skills and rule maps for this project.
- update.cmd: double-click to pull the newest code from GitHub and rebuild. .gitignore and .gitattributes: git settings.

## Status
Version 0.21.18: Game Log page (pick your own Client.txt: zone, area level, XP check, run splits, deaths and whisper notices, and a new Loot Tracker map on each new map zone; read in this browser only), Loot Tracker page (type in your drops by session and map, worth in Exalted and Divine from the saved prices, kept in this browser with a backup file), Build Planner page (a plan from your character or a .build file, with hover notes and notes on your gear slots, saved as a .build file for the game's Build Planner that also names the skills your items give you), Your Builds card on the Dashboard, other skills on the Offence tab (weapon attacks such as Forge Hammer, worked out from Path of Building 2's skill data and your weapon when its main skill has no DPS; the update also saves the skills that items grant, and the Offence tab lists them with what they do; the app can also work out a pasted weapon against yours behind the scenes, with no screen for it yet; the import now also keeps your worn items, so import your character again once to save them; the app can also work out a pasted armour piece, belt, ring or amulet against the one you wear, with no screen for it yet; the Item Analyzer now shows a Versus your build card for a pasted weapon, armour piece, belt, ring or amulet, and the Dashboard shows its build verdict; weapon numbers come from the pasted item's own header, and hidden elemental base damage comes from the game data; maximum resistance and skill level lines count too; a weapon can be compared with either weapon set, or either hand when you hold two weapons; shields, foci and quivers are compared with your off hand, block included; a jewel with each socketed jewel or an empty socket; the Build Planner's gear notes show each item with its skills and support gems, and your other worn items), Passive tree page (your character's tree on a map with search, a results list, a words drawer and keys), 14 new art backgrounds shown whole and centred, Offence tab, Dashboard damage value tidy, offence view model and Dashboard text for damage Path of Building did not work out, weapon bases in the game data, weapon damage, speed and crit maths for the coming DPS engine, skill and weapon import, recovery over time in the Defence tab, item mods in the Defence tab, Defence tab and Dashboard Defence check, defence view model, defence pack loader and monster accuracy by level, defence avoidance and damage over time, defence pools and max hit, defence hit core, defence foundations (rule packs for 1.0 and 0.5), Build Health labels, PoE2 look, art backgrounds, reworked uniques note, old build banner, game-data guard, app icon, Get latest prices button, price settings card, app skeleton, update notice, release script, hourly price data, market tables, game data import, the dashboard look, character import, the item analyzer, item price hints and the GitHub hosting files. See CHANGELOG.md.

## Run it (after P01 and Jerry's OK to install)
From D:\PROJECTS\POE2APP\app in PowerShell: npm.cmd install; npm.cmd run dev. Open the address it prints.

## Updates
The app shows its version and a What's new view, checks for a newer version, and shows a "New version available" notice with a Reload button. See PLAN.md, section Updates and release log.

## Hosting and updates (GitHub)
- Repo: https://github.com/JR683/POE2APP (public). Site: https://jr683.github.io/POE2APP/
- A GitHub Action (.github/workflows/deploy.yml) fetches the poe.ninja prices every hour (minute 17) and on every push to main, builds the app and publishes it with the prices. Prices are published, not committed to git.
- Update the app on this PC: close it, double-click update.cmd (git pull, npm.cmd ci only if package-lock.json changed, then npm.cmd run build). Then run: Set-Location D:\PROJECTS\POE2APP\app; npm.cmd run preview and open http://localhost:4173
- GitHub pauses hourly runs after 60 days with no commits. If it emails you, click Enable workflow at https://github.com/JR683/POE2APP/actions

## Credits and terms
- Prices come from poe.ninja (https://poe.ninja). They are used under the guidelines at https://poe.ninja/docs/api: one fetch per hour from the GitHub Action, a User-Agent with this repo URL as contact, ETag requests, and never the builds or profiles API. This app is not affiliated with poe.ninja.
- This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
- Skill gem, support gem and minion data comes from Path of Building Community's PoE2 fork (https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2, MIT License, dev branch), read once an hour by the GitHub Action. THIRD-PARTY-NOTICES.md has its copyright and permission text and the files used.
- Item and gem icons are (c) Grinding Gear Games. They come from GGG's picture server (web.poecdn.com, at the addresses poe.ninja gives) and the RePoE PoE2 export (https://repoe-fork.github.io/poe2/). They are downloaded once, only on the maintainer's PC (fetch-data.mjs --icons), committed under data/icons/items and shipped with the app, so the app itself asks no other site for them.
- Run the price script by hand only if you must: Set-Location D:\PROJECTS\POE2APP\app; $env:POE2APP_CONTACT='https://github.com/JR683/POE2APP'; node scripts\fetch-data.mjs --dry