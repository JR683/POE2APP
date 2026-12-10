import { describe, expect, it } from 'vitest';
import { DEFENCE_STATS, loadCharacter, parsePobXml, saveCharacter } from '../pobImport';
import cabrakankan from './__fixtures__/cabrakankan-shaman-80.json';
import cahon from './__fixtures__/cahon-invoker-72.json';
import rolow from './__fixtures__/rolow-titan-80.json';

// Jerry's real builds, as Path of Building 2 calculated them. D1 and D2 compare the engine against these numbers.
interface Fixture { name: string; className: string; ascendancy: string; level: number; treeVersion: string; targetVersion: string; defence: Record<string, number>; config: Record<string, boolean | number> }
const FIXTURES = [cahon, rolow, cabrakankan] as Fixture[];
const KNOWN: Record<string, Record<string, number>> = {
  'cahon-invoker-72': { Life: 1410, EnergyShield: 534, Armour: 110, Evasion: 2965, FireResist: 35, ColdResist: 47, LightningResist: 30, ChaosResist: 10, PhysicalMaximumHitTaken: 1954 },
  'rolow-titan-80': { Life: 1889, EnergyShield: 1339, Armour: 16977, Evasion: 2131, FireResist: 67, ColdResist: 75, LightningResist: 57, ChaosResist: 37, PhysicalDamageReduction: 63, PhysicalMaximumHitTaken: 4724, FireMaximumHitTaken: 11243 },
  'cabrakankan-shaman-80': { Life: 1815, EnergyShield: 1335, Armour: 9336, Evasion: 7, FireResist: 75, ColdResist: 75, LightningResist: 75, ChaosResist: 44, PhysicalDamageReduction: 53, PhysicalMaximumHitTaken: 4551, FireMaximumHitTaken: 13273 },
};
const EHP: Record<string, number> = { 'cahon-invoker-72': 2930.4, 'rolow-titan-80': 20655.2, 'cabrakankan-shaman-80': 11948.6 };

const toXml = (f: Fixture) => `<PathOfBuilding2>
<Build level="${f.level}" className="${f.className}" ascendClassName="${f.ascendancy}" mainSocketGroup="1" targetVersion="${f.targetVersion}">
${Object.entries(f.defence).map(([k, v]) => `<PlayerStat stat="${k}" value="${v}"/>`).join('')}<PlayerStat stat="Spec:LifeInc" value="8"/>
</Build>
<Tree activeSpec="1"><Spec treeVersion="${f.treeVersion}"/></Tree>
<Config activeConfigSet="1"><ConfigSet id="1">${Object.entries(f.config).map(([k, v]) => `<Input name="${k}" ${typeof v === 'boolean' ? 'boolean' : 'number'}="${v}"/>`).join('')}</ConfigSet></Config>
</PathOfBuilding2>`;

describe('PoB2 defence fixtures', () => {
  it('hold every defence stat with the numbers from the real builds', () => {
    expect(FIXTURES.map((f) => f.name)).toEqual(Object.keys(KNOWN));
    for (const f of FIXTURES) {
      expect(Object.keys(f.defence).sort()).toEqual([...DEFENCE_STATS].sort());
      expect(f.defence).toMatchObject(KNOWN[f.name]);
      expect(f.defence.TotalEHP).toBeCloseTo(EHP[f.name], 1);
    }
  });
  it('are read back by the importer: class, level, tree, defence stats and options', () => {
    for (const f of FIXTURES) {
      const c = parsePobXml(toXml(f));
      expect([c.className, c.ascendancy, c.level, c.treeVersion, c.targetVersion]).toEqual([f.className, f.ascendancy, f.level, f.treeVersion, f.targetVersion]);
      expect(c.defence).toEqual(f.defence);
      expect(c.config).toEqual(f.config);
    }
  });
});

describe('reading real export lines', () => {
  const XML = `<PathOfBuilding2><Build ascendClassName="Titan" className="Warrior" level="80" mainSocketGroup="1" targetVersion="0_1">
<PlayerStat stat="Armour" value="16977"/><PlayerStat stat="Spec:ArmourInc" value="247"/><PlayerStat stat="PhysicalDamageReduction" value="63"/><PlayerStat stat="EffectiveSpellSuppressionChance" value="0"/>
</Build><Config activeConfigSet="2"><ConfigSet id="1"><Input name="conditionFortify" boolean="true"/></ConfigSet><ConfigSet id="2">
<Input name="questAct 2Valley of the TitansMedallion" string="30% increased Charm Effect Duration
	+1 Charm Slot"/>
<Input name="questAct 4Halls Of The DeadNgamahu&apos;s Test" string="+5% to Fire Resistance"/>
<Input boolean="false" name="questAct 4Eye of HinekoraSilent Hall"/><Input name="enemyLevel" number="82"/>
<Placeholder name="enemyArmour" number="8063"/>
</ConfigSet></Config></PathOfBuilding2>`;
  it('keeps only defence stats and the options of the active set', () => {
    const c = parsePobXml(XML);
    expect(c.defence).toEqual({ Armour: 16977, PhysicalDamageReduction: 63 });
    expect(c.config).toEqual({ 'questAct 4Eye of HinekoraSilent Hall': false, enemyLevel: 82 });
  });
  it('saves and loads them, dropping anything damaged', () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
    const c = parsePobXml(XML);
    saveCharacter(c, store);
    expect(loadCharacter(store)).toEqual(c);
    store.setItem('poe2app.character', JSON.stringify({ ...c, defence: { Armour: 5, Life: 'x', Junk: 3 }, config: { a: true, b: 'text' } }));
    expect([loadCharacter(store)?.defence, loadCharacter(store)?.config]).toEqual([{ Armour: 5 }, { a: true }]);
  });
});
