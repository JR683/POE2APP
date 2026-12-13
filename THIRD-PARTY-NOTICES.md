# Third-party notices

POE2APP is a fan tool. It is not affiliated with or endorsed by Grinding Gear Games. This file lists what it uses from other projects and the license text those projects ask us to keep.

## Path of Building Community (PoE2 fork), MIT License

Project: https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2 (branch dev; last checked at commit 868135ae474ee4014a32e3bd6a4a1d7a6e1ad4e9, data patch 1.0.0.2.8).

What POE2APP uses from it. The hourly GitHub Action reads these files from the dev branch and publishes the trimmed result with the site (nothing from them is committed except the class starting values):
- src/Data/Gems.lua
- src/Data/Skills/act_str.lua, act_dex.lua, act_int.lua and other.lua (skill gems, weapon attack skills, item and ascendancy granted skills)
- src/Data/Skills/sup_str.lua, sup_dex.lua and sup_int.lua (support gems)
- src/Data/Skills/minion.lua, src/Data/Minions.lua and src/Data/Misc.lua (minion skills, minion types and game tables)
- src/TreeData/1_0/tree.lua (class starting attributes, saved in data/patch/class-base.json)

Thanks to David Gowor and the Path of Building Community contributors.

Copyright (c) 2016 David Gowor

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

Game data inside those files is (c) Grinding Gear Games.

## Other sources

- Prices: poe.ninja (https://poe.ninja), used under its API guidelines.
- Item bases, mods and icons: the RePoE PoE2 export (https://repoe-fork.github.io/poe2/). Item and gem icons are (c) Grinding Gear Games.
- Passive tree: Grinding Gear Games' skill tree export (https://github.com/grindinggear/poe2-skilltree-export).
