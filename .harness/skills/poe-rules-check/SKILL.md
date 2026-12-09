---
name: poe-rules-check
description: Checklist to run before adding or changing any POE2APP feature that reads the game, screen, clipboard, files or network, so the app stays inside Grinding Gear Games' third-party rules. Use before data fetching, item capture, Client.txt, overlays, hotkeys or build file export.
triggers: [clipboard, hotkey, overlay, Client.txt, fetch, trade, api, ocr, screen, macro, export, build file]
---
# poe-rules-check

Read .harness/rules/maps/ggg-rules.md first (short). Then answer each question in one line before writing code. If any answer is "yes" to a forbidden item, do not build it; tell Jerry and offer the allowed alternative.

1. Does it read game memory, inject code, change game files, or send keys or clicks to the game? Forbidden.
2. Does it read the screen or use OCR? Forbidden here.
3. Does it read the clipboard? Only after the user pastes into the app, or once per manual key press with a visible notice.
4. Does it read Client.txt? Only with a user-picked file, an on-screen switch and a visible display of what is read. Never act on the game from it.
5. Which network endpoint does it call? Only documented ones (see map poe2-data-sources). Never trade2, poe.ninja builds or profile APIs, POESESSID or cookies.
6. If it calls poe.ninja, is it the scheduled data script (max once an hour, User-Agent set, ETag respected)? The browser app must read our saved JSON only.
7. Does it write a file for the game? Only a .build file into Documents\My Games\Path of Exile 2\BuildPlanner (or a download), nothing else.
8. Does the UI show the not-affiliated footer and avoid GGG logos?
Finish with one line: "Rules check: OK" or "Rules check: blocked, reason".