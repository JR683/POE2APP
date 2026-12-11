// DX5b: the Damage over time card on the Offence tab (approved mockup DMGEXT-C, right). Everything comes from dotView.ts.
import { useEffect, useState } from 'react';
import type { MechanicsPack } from '../defence/types';
import { CONF_LABEL } from '../defenceUi';
import type { SkillData } from '../skillDataLib';
import { attackView } from './attackView';
import { armourKOf, loadPick, makeBasis } from './enemyPick';
import type { GemSet } from './gemLoader';
import { loadTicks } from './modPool';
import type { ModPool } from './modPool';
import { damageUse } from './skillMaths';
import type { Offence } from './skills';
import { dotView, loadPobConsts } from './dotView';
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
  consts?: Record<string, number> | null;
}

export default function DotCard(p: Props) {
  const [loaded, setLoaded] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    if (p.consts !== undefined) return;
    let live = true;
    loadPobConsts().then((c) => {
      if (live) setLoaded(c);
    });
    return () => {
      live = false;
    };
  }, [p.consts]);
  if (!p.offence || !p.set) return null;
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
  const a = attackView(use, b, { skills: p.skills ?? null, ws: p.ws ?? null, cls: p.cls ?? null }, 'one');
  const r = a ? a.result : use.result;
  const ctx = { pack: p.pack ?? null, game: p.consts ?? loaded, tables: p.tables };
  const v = r ? dotView(b, r, use.name, ctx) : null;
  if (!v) return null;
  return (
    <section className="card def-card dx-card dx-dot">
      <div className="sup-top">
        <h3>
          <span className="dx-kind">Over time</span> Damage over time
        </h3>
        <span className="cf cf-unverified">{CONF_LABEL.unverified}</span>
      </div>
      <div className="table-wrap">
        <table className="sup-t dx-stack">
          <thead>
            <tr>
              <th>Source</th>
              <th>Rule</th>
              <th className="n">A second</th>
            </tr>
          </thead>
          <tbody>
            {v.rows.map((x) => (
              <tr key={x.source}>
                <td>
                  <b>{x.source}</b>
                  {x.sub ? <small>{x.sub}</small> : null}
                </td>
                <td data-l="Rule">{x.none ? <span className="fx nc">{x.rule}</span> : x.rule}</td>
                <td className="n" data-l="A second">
                  {x.value}
                  {x.valueSub ? <small>{x.valueSub}</small> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {v.differ ? (
        <div className="dx-differ">
          <b>Rules differ:</b> {v.differ}
        </div>
      ) : null}
      <p className="dx-note">
        <b>{v.apart}</b>
      </p>
      {v.expected ? <p className="dx-note">{v.expected}</p> : null}
    </section>
  );
}
