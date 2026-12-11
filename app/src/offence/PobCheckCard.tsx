// O8a: the check against Path of Building, drawn at the bottom of the main skill card. Everything comes from pobCheck.ts. Named PobCheckCard so Windows, which ignores case, never mixes it up with pobCheck.ts.
import { useEffect } from 'react';
import { CONF_LABEL } from '../defenceUi';
import { addMatch, loadChecks, saveChecks } from './gemLedger';
import type { PobCheck } from './pobCheck';

export default function PobCheckPart({ v }: { v: PobCheck | null }) {
  const s = v?.save ?? null;
  const key = s ? `${s.patch}|${s.ids.join(',')}` : '';
  useEffect(() => {
    if (!s) return;
    const day = new Date().toISOString().slice(0, 10);
    saveChecks(addMatch(loadChecks(), s.ids, s.prints, s.how, day, s.patch).entries);
  }, [key]);
  if (!v) return null;
  const conf = v.match ? 'community-tested' : 'unverified';
  return (
    <div className="o8">
      <div className="o8-h">
        <div className="dx-h">Check against Path of Building</div>
        <span className={`cf cf-${conf}`}>{CONF_LABEL[conf]}</span>
      </div>
      <div className={v.match ? 'o8-state ok' : 'o8-state'}>
        <b>{v.label}</b>
        <span>{v.text}</span>
      </div>
      <div className="table-wrap">
        <table className="sup-t dx-stack">
          <thead>
            <tr>
              <th>Number</th>
              <th className="n">{v.appHead}</th>
              <th className="n">{v.pobHead}</th>
              <th>Difference</th>
            </tr>
          </thead>
          <tbody>
            {v.rows.map((r) => (
              <tr key={r.label}>
                <td>{r.label}</td>
                <td className="n" data-l={v.appHead}>
                  {r.app}
                </td>
                <td className="n" data-l={v.pobHead}>
                  {r.pob}
                </td>
                <td data-l="Difference">
                  {r.diff ? `${r.diff} ` : null}
                  <span className={`fx ${r.fx.tone}`}>{r.fx.text}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {v.missing.length ? (
        <>
          <p className="def-hint o8-miss">
            <b className="sup-nc">Still to count before a match can be claimed:</b>
          </p>
          <ul className="o8-list">
            {v.missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </>
      ) : null}
      {s ? (
        <p className="dx-note o8-saved">
          Saved on this device: {s.ids.length} gems. Export them from Gem checks under Where the damage comes from.
        </p>
      ) : null}
      <p className="dx-note">{v.note}</p>
    </div>
  );
}
