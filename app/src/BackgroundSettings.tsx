import { ART_CREDIT, ART_ORDER, INTERVALS, artLabel, thumbUrl } from './backgroundLib';
import type { Mode, Strength } from './backgroundLib';
import type { BackgroundApi } from './useBackground';

const STRENGTHS: [Strength, string][] = [['subtle', 'Subtle'], ['normal', 'Normal'], ['bold', 'Bold']];
const MODES: [Mode, string][] = [['panel', 'When I change panel'], ['timer', 'On a timer'], ['fixed', 'One fixed picture']];
const intervalLabel = (s: number) => (s < 60 ? `${s} s` : `${s / 60} min`);

export default function BackgroundSettings({ bg }: { bg: BackgroundApi }) {
  const { settings: s, shown } = bg;
  return (
    <section className="card set-card bg-card">
      <div className="bg-head">
        <h3>Background art</h3>
        <label className="switch">
          <input type="checkbox" checked={s.on} onChange={(e) => bg.update({ on: e.target.checked })} />
          <span className="switch-track" aria-hidden="true"><span className="switch-knob" /></span>
          <span>Art backgrounds: <strong>{s.on ? 'On' : 'Off'}</strong></span>
        </label>
      </div>
      <fieldset className="bg-fields" disabled={!s.on}>
        <div className="bg-grid">
        <div>
          <h4>How strong the art shows</h4>
          <div className="seg">
            {STRENGTHS.map(([k, label]) => (
              <button key={k} className={s.strength === k ? 'seg-btn on' : 'seg-btn'} aria-pressed={s.strength === k} onClick={() => bg.update({ strength: k })}>{label}</button>
            ))}
          </div>
          <p className="pub-note">Normal is the default and keeps all text easy to read.</p>
          <h4>When the background changes</h4>
          <div className="radio-list">
            {MODES.map(([k, label]) => (
              <label key={k} className="radio">
                <input type="radio" name="bgmode" checked={s.mode === k} onChange={() => bg.update({ mode: k })} />
                <strong>{label}</strong>
                {k === 'panel' ? <span className="muted">(default: each panel has its own picture)</span> : null}
                {k === 'fixed' ? <span className="muted">(pick it on the right)</span> : null}
                {k === 'timer' ? (
                  <span className="seg small">
                    {INTERVALS.map((n) => (
                      <button key={n} className={s.seconds === n ? 'seg-btn on' : 'seg-btn'} aria-pressed={s.seconds === n} onClick={() => bg.update({ mode: 'timer', seconds: n })}>{intervalLabel(n)}</button>
                    ))}
                  </span>
                ) : null}
              </label>
            ))}
          </div>
          <p className="bg-actions">
            <label className="check"><input type="checkbox" checked={s.shuffle} onChange={(e) => bg.update({ shuffle: e.target.checked })} /> Shuffle (random order)</label>
            <button className="btn" onClick={bg.next}>Next picture</button>
          </p>
          <p className="pub-note">Now showing: {artLabel(shown)} (picture {shown} of {ART_ORDER.length}). Saved on this PC only.</p>
        </div>
        <div>
          <h4>Pictures ({ART_ORDER.length})</h4>
          <div className="thumb-grid">
            {ART_ORDER.map((n) => (
              <button key={n} className={n === shown ? 'thumb current' : 'thumb'} aria-pressed={n === shown} aria-label={`Use picture ${n}: ${artLabel(n)}`} onClick={() => bg.pick(n)}>
                <img src={thumbUrl(n)} alt="" loading="lazy" />
                <span className="thumb-label">{artLabel(n)}</span>
              </button>
            ))}
          </div>
        </div>
        </div>
      </fieldset>
      <p className="pub-note">{ART_CREDIT}. Used as decoration only; this app is not affiliated with Grinding Gear Games.</p>
    </section>
  );
}
