# POE2APP: project map

Read this first in every chat. At the end of each finished step, tick the checklist and rewrite "Current state". Keep this file under 7,000 characters: it is loaded into every prompt.

## What it is
A Path of Exile 2 companion for Jerry: market prices (poe.ninja data), paste-an-item check, passive tree viewer, build planner with .build export, and an explainable next-node and next-upgrade advisor. Plain language in the UI; Jerry is not a pro developer.
- Project folder: D:\PROJECTS\POE2APP. Git repo: https://github.com/JR683/POE2APP (public). Only Jerry commits and pushes.
- Full plan: PLAN.md (read it before a new milestone). Data and rules maps: .harness/rules/maps (read_file).
- Skills (.harness/skills, use_skill or /name): release-cut, poe-rules-check.

## Stack
Vite + React + TypeScript, Vitest tests, PWA (hand-written service worker, no plugin). No server. Hosted on GitHub Pages (hourly Action). It stays a web app: no Tauri wrapper.

## Folder layout
- app/            the Vite project (src/, scripts/).
- data/           saved JSON: data/prices (hourly poe.ninja copies, not in git), data/game (item bases, later tree, mods and gems), data/mechanics (defence rule packs, one per patch). data/ is the app's public folder: data/prices/x.json is read as prices/x.json. Only app/scripts/fetch-data.mjs calls poe.ninja; the app never does.
- .harness/skills, .harness/rules/maps   Harness skills and maps.
- AGENTS.md, PLAN.md, README.md, CHANGELOG.md, BUILD-LOG.md, update.cmd, .gitignore   project files in the root.

## Commands (PowerShell 5: use ; not &&; run from D:\PROJECTS\POE2APP\app)
- Install: npm install   (ask Jerry first, once; he types OK in chat).
- Dev: npm run dev   Test: npm run test:run   Build: npm run build   Type check: npm run typecheck
- Jerry's PowerShell blocks npm.ps1: in anything written for Jerry use npm.cmd (for example npm.cmd run preview).
- Release (skill release-cut), from app\: node scripts\release.mjs <version> [--dry]; then npm run build.
- Prices (Jerry's call): set POE2APP_CONTACT, then from app\: node scripts\fetch-data.mjs [--dry] [--force]. A paste never runs it, not even --dry.
- Never run the full test suite except in a batch-end paste; run only the tests for the files you changed.
- Hosting: a push to main, or the hourly :17 run, deploys to https://jr683.github.io/POE2APP/ . update.cmd pulls and rebuilds. Agents never run git.

## Rules for every paste
1. One small step at a time; say which roadmap item (P01...) you are doing. Stop when its pass check is met.
2. CHANGELOG: every paste that changes the app adds a line under "Unreleased" in CHANGELOG.md. Cutting a release is a separate step: use skill release-cut. Never edit old released entries.
3. Show the version in the app footer and a What's new view (read from the built changelog).
4. Existing files: edit_file with anchors only. Never use replace_lines, write_file or apply_patch.
5. No literal think tags in any file. No secrets or keys in any file. Never put a Tauri or any private signing key in the project.
6. Do not run git commit, git push, git add, checkout, reset or stash. Jerry does that.
7. Do not delete files you did not create. Do not touch anything outside D:\PROJECTS\POE2APP.
8. Do not install packages beyond the ones the paste names, and ask Jerry before any new npm install.

## GGG rules (hard limits; run skill poe-rules-check before adding any feature that touches the game, screen, clipboard, files or network)
- Never read game memory, inject, change game files, or send keys or clicks to the game. No automation, no timers that act on the game.
- Item text comes only from the user pasting it (or one read per manual key press). Never read the screen, never OCR.
- Client.txt only if the user picks the file and switches the panel on; show what is read; never turn log lines into game input.
- Only documented endpoints: poe.ninja economy (leagues, exchange, stash item overview) and GGG docs endpoints. Never use pathofexile.com/api/trade2, poe.ninja builds/profile APIs, POESESSID or any cookie.
- poe.ninja: fetch only in the scheduled data script, at most once per hour, with User-Agent "poe2app/<version> (contact: https://github.com/JR683/POE2APP)", respect ETag and cache headers. The browser app reads our own saved JSON, never poe.ninja directly. Credit poe.ninja in the app and README.
- Show this footer text in the app: "This product isn't affiliated with or endorsed by Grinding Gear Games in any way." Never use GGG logos.
- Never hardcode a league or patch name. Every data file carries patch, league, and fetched-at time. The app shows how old it is.
- Item and gem icons from web.poecdn.com and RePoE: local personal builds only, never in the public build; shared versions use generic art.

## Quality bar
- Every feature has a short test on sample data. Explanations come from the app's numbers. If a price is unknown say so; never invent one.
- Accessible: keyboard works, text readable, no color-only meaning. Empty states have a plain message.

## Checklist (tick when its pass check is met)
- [x] P01 Foundation
- [x] P02 Updates and release
- [x] P03 Price data pipeline
- [x] P04 Market screens
- [x] P05 Game data import
- [x] P28 Dashboard theme
- [x] P29 Character import (M8)
- [x] P06 Item parser
- [x] P07 Item check
- [x] D0 Defence foundations
- [x] D1 Defence hit core
- [x] D2 Defence pools, avoidance, damage over time and max hit
- [x] D3a/D3b Defence view model, Defence tab, Dashboard card
- [x] D5 item mods (passive tree not read)
- [x] D6 recovery over time
- [ ] O DPS engine (O1a to O5b done; O6 support gems change damage; O7 passive tree feeds damage; O8 check skill damage vs PoB2, drop Unverified)
- [x] P08 Passive tree viewer
- [x] P09 Build planner and .build export
- [x] P10 Item versus build
- [ ] P11 Node advisor
- [ ] G Gem system (after P11): browse all gems, supports that fit a skill, compare setups with the damage engine, fill Skill & Supports
- [ ] P12 Price history
- [x] GLOG1 Game Log page: Client.txt zones, XP, runs, deaths, whispers, Loot Tracker maps
- [ ] P13 rest: campaign map (after 1.0 data), Ctrl+C price check
- [x] LOOT1 Loot Tracker
- [ ] P14 Batch check and 1.0 candidate
- [x] P15 Tauri wrapper: DROPPED (the app stays a web app)

## Current state
Version 0.21.39. GLOG1 Game Log (GameLog.tsx, gameLogLib.ts, gameLogFile.ts); LOOT1 Loot Tracker (LootTracker.tsx, lootLib.ts); icons IC1, IC2, SK1 (iconsLib.ts, ItemIcon.tsx, SkillIcon.tsx); GN1 gear notes (gearBlocks.ts, GearNotes.tsx); VS cards (vs*.ts, bases.json splits); P09, P10 Build Planner (buildFileLib.ts, planStore.ts, BuildPlanner.tsx, gearRows.ts); O1a to O6d (app/src/offence, skillDataLib.ts, gemDataLib.ts, gemRulesLib.ts, itemVs*.ts, ItemVsCard.tsx); P08 tree (app/src/tree); D0 to D6 (app/src/defence, packs); P01 to P07, P28, P29, LAUNCH, BG, STYLE, POLISH and GH done.