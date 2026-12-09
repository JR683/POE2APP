---
description: Where POE2APP gets its data (poe.ninja PoE2 economy API endpoints and fields, GGG currency-exchange and build planner file format, passive tree export, RePoE fork, Path of Building 2), with limits and licences. Read before writing any fetch script, data loader or file format code.
---
# Map: PoE2 data sources (checked 2026-12-08)

## poe.ninja economy API (base https://poe.ninja)
- GET /poe2/api/economy/leagues -> [{id, name}]. On 2026-12-08 it listed only Standard and Hardcore (between leagues). Handle "no challenge league" without crashing; the first entry is normally the current challenge league.
- GET /poe2/api/economy/exchange/current/overview?league={league}&type={type}
  type: Currency, Fragments, Abyss, UncutGems, LineageSupportGems, Essences, SoulCores, Idols, Runes, Ritual, Expedition, Delirium, Breach, Verisium.
  Response: core{primary, secondary, rates, items[]}, lines[]{id, primaryValue, volumePrimaryValue, maxVolumeCurrency, maxVolumeRate, sparkline}.
- GET /poe2/api/economy/stash/current/item/overview?league={league}&type={type}
  type: UniqueWeapons, UniqueArmours, UniqueAccessories, UniqueFlasks, UniqueCharms, UniqueJewels, UniqueSanctumRelics, UniqueTablets, PrecursorTablets.
  lines[]: id, itemId, detailsId, name, baseType, variant, category, primaryValue, listingCount, corrupted, levelRequired, limitedTo, radius, implicit/explicit/grantedSkill/property/requirement/utility modifiers, flavourText, icon, sparkLine.
- Rules: data refreshes about hourly; HTTP cache about 5 minutes with ETag; send User-Agent with app and contact; proxy through our own cache (the scheduled script); do not clone the site. No stability promise. Builds, profile, character, PoB and authentication endpoints are internal: never use.
- The API sent no browser cross-origin headers when tested, so the web app cannot call it directly.

## GGG documented API (https://www.pathofexile.com/developer/docs/reference)
- Currency exchange (public): GET https://web.poecdn.com/api/currency-exchange/poe2[/<id>]. Hourly digests of past trades by market pair, no current hour. Backup for currency history.
- No public stash feed for PoE2. No official PoE2 trade search API (trade2 is undocumented; do not use).
- Build Planner (PoE2): *.build JSON files (version 1, experimental) in Documents\My Games\Path of Exile 2\BuildPlanner, or uploaded through pathofexile2.com. Build{name, author?, link?, description?, ascendancy?, passives[], skills[], inventory_slots[]}; passive ids are PassiveSkills table ids (example strength89), skills are BaseItemTypes ids (Metadata/Items/Gems/SkillGemEarthquake). additional_text supports markup like <m>{<red>{text}}.

## Game data
- GGG passive tree: https://github.com/grindinggear/poe2-skilltree-export (data.json, about 5 MB). Official, no licence file; use for this app, keep the notice.
- RePoE fork PoE2 export: https://repoe-fork.github.io/ (mods, stats, stat_translations, base_items, gems). Code MIT; data belongs to GGG.
- Path of Building 2 (MIT): https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2 . Reference for calculations and hand-kept unique item data.
- Exiled Exchange 2 (MIT): item text parsing ideas.
- No licence (read only, do not copy): poe2-tools/poe2-build-planner, JayRichh/poe2, svhlDev/poe2-data.