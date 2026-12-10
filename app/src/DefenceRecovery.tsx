// D6b: the Recovery card of the Defence tab (Life regeneration, Energy Shield recharge, Runic Ward, Recoup). Numbers come from the view model only.
import type { DefenceView } from './defence/view';
import { Badge, Maths, Rules } from './DefenceParts';
import { num, pct } from './defenceUi';

export function RecoveryCard({ v }: { v: DefenceView }) {
  const r = v.recovery;
  if (!r) return null;
  const back = r.esBackToFull === null ? '--' : `${r.esBackToFull.toFixed(1)} s`;
  const tiles = [
    <div key="es"><small>Shield back to full</small><b>{back}</b></div>,
    ...(r.recoup ? [<div key="rc"><small>Recoup, Life</small><b>+{num(r.recoup.life)}</b></div>] : []),
    ...(r.bleedPerSec !== null ? [<div key="bl"><small>Regen vs Bleed</small><b>{num(r.lifeRegen)} / {num(r.bleedPerSec)}</b></div>] : []),
  ];
  return (
    <section className="card def-card">
      <h3>Recovery<Badge c={r.confidence} /></h3>
      <dl className="kv kvr">
        <dt>Life regeneration</dt><dd>{r.lifeRegen > 0 ? <>{num(r.lifeRegen, 1)}/s <small className="muted">({pct(r.lifeRegenPct)} of Life)</small></> : 'none'}</dd>
        <dt>Energy Shield recharge</dt><dd>{r.hasEs ? `${num(r.esPerSec)}/s after ${r.esDelaySec} s` : 'none'}</dd>
        <dt>Runic Ward regeneration</dt><dd>{r.hasWard ? `${num(r.wardRegen, 1)}/s` : 'none'}</dd>
        {r.recoup ? <><dt>Recoup</dt><dd>{r.recoup.text} as Life, over {r.recoup.overSec} s</dd></> : null}
      </dl>
      <div className={`sum sum${tiles.length}`}>{tiles}</div>
      <p className="def-hint">After the {num(v.example.size)} {v.example.type} hit chosen above. Shield recharge is the base rate ({num(r.esPct, 1)}% a second after a {r.esDelaySec} s delay); recharge speed mods are not in the Path of Building export. Regeneration comes from Path of Building. Runic Ward regeneration is shown but not taken off the damage. Recoup is read from item lines when you import (import again if you saved the build before version 0.20.0). <Rules rules={r.rules} /></p>
      <Maths label="Show the maths">
        <p>Shield recharge: <code>{num(v.pools.energyShield)} × {num(r.esPct, 1)}% = {num(r.esPerSec)}/s</code>, starting {r.esDelaySec} s after the last Shield loss.</p>
        {r.hasEs ? <p>Back to full: <code>{r.esDelaySec} s + {num(r.esLost)} ÷ {num(r.esPerSec)} = {back}</code>.</p> : null}
        {r.recoup ? <p>Recoup: <code>{num(r.recoup.life)} Life</code> spread over {r.recoup.overSec} s ({num(r.recoup.perSec, 1)}/s), from the damage this hit takes. Hits only, not Bleed, Poison or Ignite.</p> : null}
      </Maths>
    </section>
  );
}
