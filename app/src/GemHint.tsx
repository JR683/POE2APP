// KI3: draws the gem hint on the Character page (with a button to My skills & supports) and above the skill picker on the Offence page.
import { gemHint } from './offence/gemHint';
import type { Offence } from './offence/skills';

export function GemHint({ offence, onOpen, here = false }: { offence?: Offence; onOpen?: () => void; here?: boolean }) {
  const h = gemHint(offence, here);
  if (!h) return null;
  return (
    <div className="gem-hint" role="note">
      <p className={h.level === 'warn' ? 'rec-note' : 'def-hint'}>{h.text}</p>
      {onOpen && !here ? <button type="button" className="btn" onClick={onOpen}>Open My skills &amp; supports</button> : null}
    </div>
  );
}
