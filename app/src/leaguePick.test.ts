// League choice and thin-list flags. Fixtures use the 1.0 launch names plus made-up ones: nothing is tied to a name.
import { describe, expect, it } from 'vitest';
import { THIN_CURRENCY_MIN, THIN_LIST_MIN, explainLeaguePick, isVariantLeague, markThin, parsePriceIndex, pickLeague } from './pricesLib';

const L = (...ids: string[]) => ids.map((id) => ({ id, name: id }));
const N = 'Conquerors of Wraeclast';
const NEW = { league: N, challenge: true };
const STD = { league: 'Standard', challenge: false };
const LAUNCH = L(N, `Hardcore ${N}`, `Solo Self-Found ${N}`, `HC SSF ${N}`, 'Standard', 'Hardcore');
const entry = (type: string, count: number, ok = true, kind = 'exchange') => ({ kind, type, count, ok, thin: undefined as boolean | undefined });

describe('league choice', () => {
  it('uses Standard and says so when only Standard and Hardcore are listed', () => {
    const list = L('Standard', 'Hardcore');
    expect(pickLeague(list)).toEqual(STD);
    expect(explainLeaguePick(list, pickLeague(list))).toContain('No challenge league found');
  });

  it('picks the new league from a launch list, whatever the order', () => {
    expect(pickLeague(LAUNCH)).toEqual(NEW);
    expect(pickLeague([...LAUNCH].reverse())).toEqual(NEW);
    expect(explainLeaguePick(LAUNCH, pickLeague(LAUNCH))).toContain(`Using the challenge league ${N}.`);
    expect(explainLeaguePick(LAUNCH, pickLeague(LAUNCH))).toContain(`HC SSF ${N}`);
  });

  it('falls back to Standard when only hardcore, SSF or solo copies exist', () => {
    expect(pickLeague(L(`Hardcore ${N}`, `HC SSF ${N}`, `Solo Self-Found ${N}`, 'Standard', 'Hardcore'))).toEqual(STD);
  });

  it('rejects HC, SSF, solo, self-found and Ruthless anywhere in the name', () => {
    for (const bad of [`${N} HC`, `${N} (HC)`, `${N} HC SSF`, `${N} SSF`, `${N} Solo`, `${N} Self-Found`, `Ruthless ${N}`, `HCSSF ${N}`]) {
      expect(isVariantLeague(bad), bad).toBe(true);
      expect(pickLeague(L(bad, 'Standard')), bad).toEqual(STD);
    }
    expect(isVariantLeague('Archcrown Season')).toBe(false);
    expect(pickLeague(L(`${N} HC`, `${N} (HC)`, N, 'Standard', 'Hardcore'))).toEqual(NEW);
  });

  it('prefers the current league over an old Early Access or event league listed first', () => {
    expect(pickLeague(L('Rise of the Abyssal Early Access', N, 'Standard'))).toEqual(NEW);
    expect(pickLeague(L('Fate of the Vaal (Early Access)', 'Hardcore Fate of the Vaal', N, 'Standard'))).toEqual(NEW);
    expect(pickLeague(L('Weekly Event Special', N, 'Standard'))).toEqual(NEW);
  });

  it('can still use an Early Access league when it is the only one, and warns', () => {
    const list = L('Old Early Access', 'Standard');
    expect(pickLeague(list)).toEqual({ league: 'Old Early Access', challenge: true });
    expect(explainLeaguePick(list, pickLeague(list))).toContain('Early Access or event league');
  });

  it('is not tied to any name and handles odd lists', () => {
    expect(pickLeague(L('Quartz Moon', 'Standard'))).toEqual({ league: 'Quartz Moon', challenge: true });
    expect(pickLeague([])).toEqual({ league: null, challenge: false });
    expect(pickLeague(L('Hardcore', `HC ${N}`))).toEqual({ league: null, challenge: false });
  });
});

describe('thin lists', () => {
  it('does not flag a healthy league, even if every unique list is empty', () => {
    const files = [entry('Currency', 52), entry('Fragments', 23), entry('UniqueWeapons', 0, true, 'item'), entry('Gone', 0, false)];
    expect(markThin(files)).toEqual({ thin: false, reason: '' });
    expect(files.map((f) => f.thin)).toEqual([false, false, true, false]);
  });

  it('flags a league whose currency list is small or missing', () => {
    expect(markThin([entry('Currency', THIN_CURRENCY_MIN - 1), entry('Fragments', 30)]).reason).toContain(`Only ${THIN_CURRENCY_MIN - 1} currency prices`);
    expect(markThin([entry('Fragments', 30)]).reason).toContain('Currency list is missing');
  });

  it('flags a league when half of the currency-style lists are nearly empty', () => {
    const files = [entry('Currency', 40), entry('Fragments', 2), entry('Abyss', THIN_LIST_MIN - 1), entry('Runes', 60)];
    expect(markThin(files).reason).toContain('2 of 4');
    expect([files[1].thin, files[3].thin]).toEqual([true, false]);
  });

  it('reads the league note and thin flags from index.json, and defaults for older files', () => {
    const base = { schema: 1, fetchedAt: '2026-12-11T20:00:00Z', league: N, challengeLeague: true };
    const file = { kind: 'exchange', type: 'Currency', file: 'exchange-Currency.json', count: 3, ok: true };
    const parsed = parsePriceIndex(JSON.stringify({ ...base, files: [{ ...file, thin: true }], leagueNote: 'Using it.', thin: true, thinReason: 'Only 3.' }));
    expect(parsed).toMatchObject({ leagueNote: 'Using it.', thin: true, thinReason: 'Only 3.' });
    expect(parsed?.files[0].thin).toBe(true);
    expect(parsePriceIndex(JSON.stringify({ ...base, files: [file] }))).toMatchObject({ leagueNote: '', thin: false, thinReason: '' });
  });
});
