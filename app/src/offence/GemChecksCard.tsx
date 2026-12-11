// O8b: the Gem checks block under Where the damage comes from. Everything comes from gemChecks.ts and gemLedger.ts. Named GemChecksCard so Windows, which ignores case, never mixes it up with gemChecks.ts.
import { useState } from 'react';
import type { MechanicsPack } from '../defence/types';
import type { SkillData } from '../skillDataLib';
import { attackView } from './attackView';
import { armourKOf, loadPick, makeBasis } from './enemyPick';
import { gemChecks } from './gemChecks';
import type { GemStatus } from './gemChecks';
import { exportChecks, loadChecks } from './gemLedger';
import type { GemSet } from './gemLoader';
import { loadTicks } from './modPool';
import type { ModPool } from './modPool';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import type { WeaponStats } from './weapon';

interface Props {
  offence?: Offence;
  set: GemSet | null | undefined;
  pool: ModPool;
  ws?: WeaponStats | null;
  cls?: string | null;
  skills?: SkillData | null;
  level?: number;
  tables?: Record<string, number[]> | null;
  pack?: MechanicsPack | null;
}
const CHIP: Record<GemStatus, [string, string]> = {
  checked: ['cf-community-tested', '\u25d0 Checked'],
  changed: ['cf-unverified', '? Changed'],
  unverified: ['cf-unverified', '? Unverified'],
  nc: ['cf-unverified', '? Not counted'],
};
const FILE = 'poe2app-gem-checks.json';

function download(text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = FILE;
  a.click();
  URL.revokeObjectURL(url);
}

export default function GemChecks(p: Props) {
  const [device] = useState(() => loadChecks());
  if (!p.offence || !p.set?.gems) return null;
  const b = makeBasis({
    o: p.offence,
    set: p.set,
    pool: p.pool,
    ticked: loadTicks(),
    pick: loadPick(),
    level: p.level,
    tables: p.tables,
    armourK: armourKOf(p.pack ?? null),
    weapon: p.ws?.damage,
  });
  const use = damageUse(p.offence, p.set).use;
  const av = attackView(
    use,
    b,
    { skills: p.skills ?? null, ws: p.ws ?? null, cls: p.cls ?? null },
    'one',
  );
  const attack = !!av;
  const v = gemChecks(b, use.name, attack, device, av?.open); // HIT5
  return (
    <div className="o8">
      <div className="o8-h">
        <div className="dx-h">Gem checks</div>
        <span className="sup-phase">data {v.patch}</span>
      </div>
      <div className="o8-tiles">
        {v.tiles.map((t) => (
          <div className="tile" key={t.label}>
            <div className="k">{t.label}</div>
            <div className="big">{t.value}</div>
            <small>{t.sub}</small>
          </div>
        ))}
      </div>
      <div className="table-wrap">
        <table className="sup-t dx-stack">
          <thead>
            <tr>
              <th>Gems in this build</th>
              <th>Status</th>
              <th>Why</th>
            </tr>
          </thead>
          <tbody>
            {v.rows.map((r) => (
              <tr key={r.names.join(',')}>
                <td>
                  <b>{r.names.join(', ')}</b>
                  <small>{r.kind}</small>
                </td>
                <td data-l="Status">
                  <span className={`cf ${CHIP[r.status][0]}`}>{CHIP[r.status][1]}</span>
                </td>
                <td data-l="Why">{r.why}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {device.length ? (
        <p className="o8-exp">
          <button type="button" className="o8-btn" onClick={() => download(exportChecks(device))}>
            Export checks (numbers only)
          </button>
          <span className="dx-note">
            Saves {FILE}. Then in PowerShell: node scripts\apply-gem-checks.mjs with that file adds them to
            data/gems/verified.json for everyone.
          </span>
        </p>
      ) : (
        <p className="dx-note">
          Nothing to export yet: a match against Path of Building is saved here on its own.
        </p>
      )}
      <p className="dx-note">
        A gem counts as checked only while its game data is unchanged. A data refresh that changes a gem moves
        it to Changed.
      </p>
    </div>
  );
}
