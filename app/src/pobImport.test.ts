import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Dashboard from './Dashboard';
import { clearCharacter, importPobCode, loadCharacter, parsePobXml, saveCharacter, statValue, unpackCode } from './pobImport';

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
<Build level="87" className="Sorceress" ascendClassName="Infernalist" mainSocketGroup="2" targetVersion="0_1">
<PlayerStat stat="TotalDPS" value="187342.5"/><PlayerStat stat="Life" value="2843"/><PlayerStat stat="Mana" value="1127"/><PlayerStat stat="Spirit" value="320"/><PlayerStat stat="FireResist" value="75"/><PlayerStat stat="ColdResist" value="75"/><PlayerStat stat="LightningResist" value="75"/><PlayerStat stat="Armour" value="3218"/><PlayerStat stat="SomethingElse" value="9"/>
</Build>
<Skills activeSkillSet="1"><SkillSet id="1">
<Skill enabled="true" label="Aura"><Gem nameSpec="Precision" skillId="PrecisionPlayer"/></Skill>
<Skill enabled="true" label=""><Gem nameSpec="Added Fire Damage" skillId="SupportAddedFireDamagePlayer"/><Gem nameSpec="Fireball" skillId="FireballPlayer"/></Skill>
</SkillSet></Skills>
</PathOfBuilding2>`;

async function makeCode(xml: string): Promise<string> {
  const stream = new Blob([new TextEncoder().encode(xml)]).stream().pipeThrough(new CompressionStream('deflate'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_');
}

describe('unpacking a pasted code', () => {
  it('turns a code made with deflate back into the same XML', async () => {
    expect(await unpackCode(`  ${await makeCode(XML)}\n`)).toBe(XML);
  });

  it('refuses links, empty text, junk, other games and oversize data with a plain message', async () => {
    await expect(importPobCode('')).rejects.toThrow('Paste a Path of Building 2 code first');
    await expect(importPobCode('https://pobb.in/abc')).rejects.toThrow('web link');
    await expect(importPobCode('not a code!!')).rejects.toThrow('does not look like');
    await expect(importPobCode('aGVsbG8gd29ybGQ')).rejects.toThrow('could not be unpacked');
    await expect(importPobCode(await makeCode('<PathOfBuilding><Build level="1" className="Witch"/></PathOfBuilding>'))).rejects.toThrow('Path of Exile 1');
    await expect(importPobCode(await makeCode('hello'))).rejects.toThrow('not a Path of Building 2 build');
    await expect(unpackCode(await makeCode('a'.repeat(7_000_000)))).rejects.toThrow('far too much data');
  });
});

describe('reading the build', () => {
  const when = new Date('2026-12-09T12:00:00Z');

  it('keeps class, level, ascendancy, main skill and the named stats only', () => {
    const c = parsePobXml(XML, when);
    expect([c.className, c.ascendancy, c.level, c.mainSkill, c.importedAt]).toEqual(['Sorceress', 'Infernalist', 87, 'Fireball', '2026-12-09T12:00:00.000Z']);
    expect(c.stats).toEqual({ TotalDPS: 187342.5, Life: 2843, Mana: 1127, Spirit: 320, FireResist: 75, ColdResist: 75, LightningResist: 75, Armour: 3218 });
  });

  it('formats the dashboard rows and shows -- for what the build did not contain', () => {
    const c = parsePobXml(XML, when);
    expect(['Damage (DPS)', 'Life', 'Energy Shield', 'Armour', 'Resistances'].map((k) => statValue(c, k))).toEqual(['187,343', '2,843', '--', '3,218', '75 / 75 / 75 / 0']);
    expect(statValue(null, 'Life')).toBe('--');
  });
});

describe('saving in the browser', () => {
  it('round-trips through a store and ignores damaged data', () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
    const c = parsePobXml(XML);
    expect(saveCharacter(c, store)).toBe(true);
    expect(loadCharacter(store)).toEqual(c);
    store.setItem('poe2app.character', '{"schema":2}');
    expect(loadCharacter(store)).toBeNull();
    saveCharacter(c, store);
    clearCharacter(store);
    expect(loadCharacter(store)).toBeNull();
    expect(saveCharacter(c, null)).toBe(false);
  });
});

describe('dashboard with and without a character', () => {
  it('shows the import state first and the character after import', () => {
    const none = renderToStaticMarkup(createElement(Dashboard, { onNavigate: () => undefined }));
    expect(none).toContain('Import your character');
    const c = parsePobXml(XML);
    const html = renderToStaticMarkup(createElement(Dashboard, { onNavigate: () => undefined, character: c }));
    for (const text of ['Sorceress', 'Lv. 87', 'Infernalist', '2,843', '1,127', '187,343', 'Main skill: Fireball', 'Build Health']) expect(html).toContain(text);
    expect(html).not.toContain('Import your character');
  });
});
