---
description: Short list of Grinding Gear Games' third-party tool rules that POE2APP must follow (what is allowed, what is forbidden, required text). Read before any feature touching the game, clipboard, files or network.
---
# Map: GGG third-party rules (read 2026-12-08 at pathofexile.com/developer/docs)

Source: https://www.pathofexile.com/developer/docs . GGG can change this at any time; re-read before each milestone.

## App types
- Websites and web apps: lowest risk, preferred by GGG.
- Executable apps that run apart from the game: permitted, not encouraged. Must use a public OAuth client if using GGG APIs. New OAuth applications are not being processed at present.
- Apps that interact with the game or game files: forbidden (Terms of Use 7b, 7c, 7i), account termination.

## Macros (we build none)
Started by hand, one set function, one action that touches the game. Timers, file-change triggers and screen reading may not start a macro.

## Overlay rules (screen, clipboard, game logs)
Read only while the user knows what is done with the data. Screen or clipboard: once per manual key press. Logs are named in the scope but the per-press cap is worded for screen and clipboard; we treat logs conservatively (user-picked file, visible, no game input).

## Other
- Do not use or reverse-engineer endpoints outside the documented API (Terms of Use 7i).
- Required text in any public app: "This product isn't affiliated with or endorsed by Grinding Gear Games in any way."
- Do not imitate official GGG branding. API clients send an identifiable User-Agent with a contact.
- Respect rate-limit headers; too many 4xx responses gets access restricted.
- Do not use GGG IP to make money.