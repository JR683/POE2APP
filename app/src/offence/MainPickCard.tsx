// MS1: the Show skill dropdown in the header of the Main skill card (approved mockup MS1-A). Named MainPickCard so Windows,
// which ignores case, never mixes it up with mainPick.ts. The choices come from mainPick.ts.
import type { Choice } from './mainPick';

interface Props {
  choices: Choice[];
  current: number;
  onPick: (index: number) => void;
}
export default function MainPickCard({ choices, current, onPick }: Props) {
  return (
    <span className="ms-head">
      <label htmlFor="ms-skill">Show skill</label>
      <select
        id="ms-skill"
        className="ms-sel"
        value={current}
        onChange={(e) => onPick(Number(e.target.value))}
      >
        {choices.map((c) => (
          <option key={c.index} value={c.index}>
            {c.label}
          </option>
        ))}
      </select>
    </span>
  );
}

// The note under the Main skill card's tiles: a pick is showing (with the way back), or the saved pick is gone.
export function PickNote({
  shown,
  pob,
  stale,
  onBack,
}: {
  shown: string | null;
  pob: string;
  stale: string | null;
  onBack: () => void;
}) {
  if (shown) {
    return (
      <p className="ms-note">
        Showing <b>{shown}</b>
        {` (picked here). Path of Building's main skill is ${pob}. `}
        <button type="button" className="off-btn quiet" onClick={onBack}>
          {`Back to ${pob}`}
        </button>
      </p>
    );
  }
  if (!stale) return null;
  return (
    <p className="ms-note">{`Your saved skill ${stale} is not in this import, so ${pob}, the main skill in Path of Building, is shown.`}</p>
  );
}

// Instead of the Supports card when the picked skill has no numbers here: the plain reason, with nothing guessed.
export function PickedCard({ name, why }: { name: string; why: string }) {
  return (
    <section className="card def-card">
      <h3>{`${name}: not worked out yet`}</h3>
      <p className="def-hint">{`Not worked out here, because ${why}`}</p>
      <p className="def-hint">The Main skill card above keeps Path of Building's own numbers, dimmed.</p>
    </section>
  );
}
