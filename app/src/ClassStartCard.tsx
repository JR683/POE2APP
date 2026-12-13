// KI2: the Class starting stats card on the Defence tab: what your class gives at your level before any gear or passive tree.
import { CLASS_BASE, classStart } from './defence/classBase';
import type { ClassBaseFile } from './defence/classBase';

const n = (x: number): string => Math.round(x).toLocaleString('en-US');

export function ClassStartCard({ className, level, file = CLASS_BASE }: { className?: string; level?: number; file?: ClassBaseFile | null }) {
  if (!file) return null;
  const s = classStart(file, className ?? '', level ?? 1);
  return (
    <section className="card def-card class-start">
      <h3>Class starting stats</h3>
      {!s ? <p className="muted">{className ? 'Path of Building has no 1.0 starting values for ' + className + ' yet.' : 'This character has no class name, so the starting values are not shown.'}</p> : (
        <>
          <div className="sum">
            <div><small>Strength</small><b>{s.str}</b></div>
            <div><small>Dexterity</small><b>{s.dex}</b></div>
            <div><small>Intelligence</small><b>{s.int}</b></div>
            <div><small>Life</small><b>{n(s.life)}</b></div>
            <div><small>Mana</small><b>{n(s.mana)}</b></div>
            <div><small>Evasion</small><b>{s.evasion}</b></div>
          </div>
          <p className="def-hint">{s.className} at level {s.level}, before gear and the passive tree (your imported numbers above include both). Values from Path of Building, commit {file.source.commit.slice(0, 7)}.</p>
          <p className="def-hint"><code>Life: {s.lifeMaths}</code></p>
          <p className="def-hint"><code>Mana: {s.manaMaths}</code></p>
        </>
      )}
    </section>
  );
}
