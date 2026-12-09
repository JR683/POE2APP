# POE2APP: improved plan (2026-12-08)

Source idea: Jerry's ChatGPT conversation "Branch - PoE 2 Companion App" (https://chatgpt.com/share/6b185380-a858-83e9-9af1-e03272059ef1). Page with links: https://cursor.com/canvas/store-ca99763b-042f-4265-866b-56b1c151df61/ed399a70-cc54-43e2-84bd-7ecb7fe71ffc

## 1. Goal
One page that tells a Path of Exile 2 player: what an item is worth, whether it helps their build, which passive nodes to take next and why, and what to upgrade next. Click-to-run, no download. Not affiliated with or endorsed by Grinding Gear Games in any way.

## 2. Decision: web first, installed later only if needed
Recommendation: a static web app (PWA) hosted for free. It does prices, item check, build planner, passive tree, advisor. It cannot draw over the game or press keys in game. Wrap it in Tauri (about 8 to 12 MB installer) in milestone M4 only if Jerry wants hotkeys or a true overlay.

Evidence:
- GGG: websites are the safest tool type; executables that run apart from the game are permitted but not encouraged; apps that touch the game or its files are forbidden.
- poe.ninja asks apps to cache through their own backend and refreshes PoE2 data about hourly; the API sent no browser cross-origin headers when tested, so a web page cannot call it directly. Solution: a scheduled job saves JSON once an hour; the app reads that.
- Chrome and Edge 130+ support Document Picture-in-Picture (always-on-top window with HTML); Chrome and Edge can read a user-picked file such as Client.txt via showOpenFilePicker. Firefox and Safari cannot do the file part. A floating window over fullscreen needs testing in windowed fullscreen.
- Missing in web: global hotkeys, click-through overlay.

## 3. Top improvements over the ChatGPT plan
1. Honest pricing: no official PoE2 trade API exists; trade2 is undocumented (Terms of Use 7i). Use poe.ninja for currency, runes, uniques, gems; rares get local mod scoring plus an open-trade-site link.
2. Free hourly data pipeline (scheduled job saves JSON), compliant with poe.ninja rules and with no browser access problem.
3. Export to the game's Build Planner (.build JSON, with per-node hover notes) so the "why take this node" shows in game.
4. Built around PoE2 1.0 (Dec 11, 2026, new league Conquerors of Wraeclast, fresh Standard): no hardcoded league or patch; every data file stamped and its age shown. poe.ninja listed only Standard and Hardcore on 2026-12-08.
5. GGG rules built in (one read per press, no screen reading, no automation, required footer, no closed APIs, no OAuth dependence), plus updates and a release log from M0.

## 4. Features by milestone
- M0 Setup and release plumbing: shell, version, What's new, update notice, release script and log, deploy file, rules footer.
- M1 Market MVP: hourly price data; currency, uniques, gems, runes; trend lines; low-listings warning; paste an item for worth and reasons.
- M2 Builds and tree: passive tree viewer, build planner, .build import and export, weapon and defence comparison.
- M3 Advisor: explainable next-node and next-upgrade ranking by impact and cost; price history; optional Client.txt level and zone panel.
- M4 Later: Tauri installed version with signed auto-updater; optional local AI coach (Ollama) grounded in the app's own calculations.

## 5. Architecture
- App: Vite, React, TypeScript, Vitest. Single page, offline after first load (service worker).
- Hosting: GitHub Pages (JR683). Pushing and tagging need Jerry's explicit OK.
- Data: scripts/fetch-data.mjs (poe.ninja, max hourly, User-Agent, ETag) writes data/prices/*.json; scripts for game data write data/game/* with patch stamp. GitHub workflow runs hourly (file written by a paste, enabled by Jerry).
- Storage: saved builds in the browser, export to file. No accounts.
- Fallback: single-file build that opens by double-click with a data snapshot inside.
- Item parser: own code, ideas from Exiled Exchange 2 (MIT).
- Calculations: own small engine for weapon DPS, defences; PoB2 (MIT) as the reference for formulas. Do not recreate the whole game.

## 6. Updates and release log
Web (matches the choice):
- version in package.json (semantic). Build writes version.json.
- App checks version.json every 10 minutes and on window focus; service worker (vite-plugin-pwa, prompt mode) fetches new files and shows "New version available" with a Reload button.
- What's new view built from CHANGELOG.md at build time; footer shows the version.
- CHANGELOG.md (Keep a Changelog) for people; BUILD-LOG.md for each build (version, date, what changed, build command, result).
- scripts/release.mjs bumps the version, rolls Unreleased into the new version, appends BUILD-LOG, and stops on failed tests or build. Harness skill release-cut drives it.
- Deploy: GitHub Pages workflow on a version tag.
Installed (M4 only): Tauri updater with signed releases; private key kept outside the repo and backed up before the first release (Tauri says signatures cannot be disabled and losing the key blocks all future updates); latest.json on GitHub Releases.

### Release checklist
1. CHANGELOG Unreleased has entries and no secrets or TODO text.
2. npm run typecheck; npm run test:run; npm run build all pass (from app\).
3. Version chosen: patch fixes, minor features, major only on Jerry's word (1.0.0 at the PoE2 1.0 launch if ready).
4. Run release-cut: version bumped, changelog rolled, BUILD-LOG row added.
5. Check: footer version, What's new shows the entry, version.json has the new version.
6. Check data files are fresh (as-of time) and carry patch and league stamps.
7. Rules check: poe-rules-check answers OK; footer text present.
8. Jerry commits (message "Release vX.Y.Z"), tags, and pushes. Deploy runs on the tag.
9. After deploy: open the live link, confirm version, confirm update notice appears from an older open tab.
10. Add a line to BUILD-LOG for the deploy result.

## 7. Data sources
See .harness/rules/maps/poe2-data-sources.md for endpoints and fields. Summary: poe.ninja economy API (cached hourly), GGG currency-exchange (backup), GGG poe2-skilltree-export (official tree), RePoE fork (mods, bases, gems), Path of Building 2 (MIT, reference), Exiled Exchange 2 (MIT, parser ideas). No-licence repos (poe2-build-planner, JayRichh/poe2, svhlDev/poe2-data): read only.

## 8. What GGG allows
See .harness/rules/maps/ggg-rules.md. Summary: web app fine; one read per manual key press for clipboard and screen; Client.txt only user-picked, visible, never game input; no macros; no memory, injection or game file changes; documented endpoints only; required not-affiliated line; no GGG branding.

## 9. Risks
- 1.0 launch changes tree, gems, mods: keep data swappable, re-export after the patch.
- poe.ninja can change or block: keep last good copy, show age.
- No item-level price for rares: say so.
- Chrome and Edge only for floating window and Client.txt; test in windowed fullscreen.
- GGG rules can change: re-read before each milestone.
- Small local model writes the code: small pastes, tests each time, Jerry's OK for installs, commits, pushes.

## 10. Paste roadmap (each about 30 KB or less)
- P01 Foundation: Vite, React, TypeScript scaffold in app\; tabs (Prices, Item check, Builds, Tree, What's new); version module; rules footer; CHANGELOG 0.1.0 and BUILD-LOG row. Asks Jerry's OK for npm install. Pass: npm run build and one test pass.
- P02 Updates and release tooling: version.json at build, update notice, service worker, What's new from CHANGELOG, scripts/release.mjs, Pages workflow file.
- P03 Price data pipeline: fetch script with ETag and User-Agent, saved JSON, hourly workflow file, loader with as-of time and no-league handling.
- P04 Market screens: currency, uniques, gems, runes; search; divine and exalted conversion; trends; low-listings warning.
- P05 Game data: import tree and RePoE data, trim, patch stamp, licence notes.
- P06 Item parser: pasted item text to mods and tiers, tests on samples.
- P07 Item check: price lookup, mod quality score, keep or sell hints, open-trade-site link.
- P08 Passive tree viewer: canvas, pan and zoom, node search.
- P09 Build planner and .build export: class, nodes, skills; import and export.
- P10 Item versus build: weapon DPS and defence comparison with explanations.
- P11 Node advisor: explainable suggestions, reasons in app and .build hover text.
- P12 Price history: daily snapshots, trend charts.
- P13 Client.txt panel (optional): user-picked file, level and zone, floating window, disclosure.
- P14 Batch check: full test and build run, release candidate.
- P15 Tauri wrapper (optional, M4): only with Jerry's OK; signed auto-updates.

## 11. Sources
- poe.ninja API: https://poe.ninja/docs/api
- GGG developer docs: https://www.pathofexile.com/developer/docs , https://www.pathofexile.com/developer/docs/reference
- GGG skill tree export: https://github.com/grindinggear/poe2-skilltree-export
- PoE2 market data landscape notes (July 2026): https://github.com/sin2akshay/poe-market-helper/blob/master/docs/08-poe2-market-data-landscape.md
- Overlay rules readings: https://thepoeindex.com/overlays , https://gamenewsline.com/path-of-exile-tool-rules-one-press-one-read/
- 1.0 and league date: https://ggseason.com/poe2/ , https://dotesports.com/path-of-exile/news/path-of-exile-2-conquerors-of-wraeclast-league
- Document Picture-in-Picture: https://developer.chrome.com/docs/web-platform/document-picture-in-picture
- showOpenFilePicker: https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker
- Tauri updater: https://v2.tauri.app/plugin/updater/ ; Vite PWA prompt for update: https://vite-pwa-org.netlify.app/guide/prompt-for-update.html
- RePoE fork: https://repoe-fork.github.io/ ; Path of Building 2: https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2 ; Exiled Exchange 2: https://github.com/Kvan7/Exiled-Exchange-2/