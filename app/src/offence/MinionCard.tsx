// DX6b: the Minion card on the Offence tab (approved mockup DMGEXT-C, left). Everything comes from minionView.ts and minionMaths.ts.
import { useEffect, useState } from 'react';
import { CONF_LABEL } from '../defenceUi';
import type { ConstantsData, MinionData } from '../minionDataLib';
import type { GemSet } from './gemLoader';
import { loadMinionFiles, minionUses } from './minionView';
import type { MinionFiles } from './minionView';
import type { Offence } from './skills';

interface Props {
  offence?: Offence;
  set: GemSet | null | undefined;
  minions?: MinionData | null;
  consts?: ConstantsData | null;
}

export default function MinionCard(p: Props) {
  const [loaded, setLoaded] = useState<MinionFiles | null>(null);
  const own = p.minions === undefined || p.consts === undefined;
  useEffect(() => {
    if (!own) return;
    let live = true;
    loadMinionFiles().then((f) => {
      if (live) setLoaded(f);
    });
    return () => {
      live = false;
    };
  }, [own]);
  if (!p.offence || !p.set || (own && !loaded)) return null;
  const minions = p.minions !== undefined ? p.minions : (loaded?.minions ?? null);
  const consts = p.consts !== undefined ? p.consts : (loaded?.consts ?? null);
  const uses = minionUses(p.offence, p.set, minions, consts);
  if (!uses.length) return null;
  return (
    <section className="card def-card dx-card dx-min">
      <div className="sup-top">
        <h3>
          <span className="dx-kind">Minion</span> Minions you summon
        </h3>
        <span className="cf cf-unverified">{CONF_LABEL.unverified}</span>
      </div>
      {uses.map((u) => (
        <div key={u.skill}>
          <h4 className="dx-h">
            {u.skill}, gem level {u.gemLevel}
            {u.status === 'ok' ? `, minion level ${u.minionLevel}` : ''}
          </h4>
          {u.status === 'ok' ? (
            <>
              <div className="table-wrap">
                <table className="sup-t dx-stack">
                  <thead>
                    <tr>
                      <th>Step</th>
                      <th>From the data</th>
                      <th className="n">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.steps.map((s, i) => (
                      <tr key={s.step} className={i === u.steps.length - 1 ? 'tot' : ''}>
                        <td>
                          <b>{s.step}</b>
                        </td>
                        <td data-l="From the data">{s.from}</td>
                        <td className="n" data-l="Value">
                          {s.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="dx-note">{u.note}</p>
            </>
          ) : (
            <p className="dx-note">
              <span className="fx nc">{u.note}</span>
            </p>
          )}
        </div>
      ))}
      <p className="dx-note">
        <b>Shown apart from your own damage, never added into it.</b> Path of Building 2 also applies a hidden level scaling multiplier to minion damage that is not in the saved data, so these numbers can differ from Path of Building.
      </p>
    </section>
  );
}
