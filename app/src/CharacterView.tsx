import { useState } from 'react';
import { STAT_LABELS, importPobCode } from './pobImport';
import type { Character } from './pobImport';
import BuildBanner from './BuildBanner';

interface Props {
  character: Character | null;
  onImport: (c: Character) => void;
  onClear: () => void;
}

export default function CharacterView({ character, onImport, onClear }: Props) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function run() {
    setBusy(true);
    try {
      const c = await importPobCode(code);
      onImport(c);
      setCode('');
      setMessage({ ok: true, text: `Imported ${c.className}, level ${c.level}. The dashboard now shows this character.` });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'The import failed.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dash">
      <BuildBanner character={character} />
      <section className="card char-import">
        <h3>Import your character</h3>
        <p>
          In Path of Building 2 open Import/Export Build, press Generate, then Copy, and paste the code here. It is read in this browser only; nothing is sent anywhere.
        </p>
        <textarea aria-label="Path of Building 2 code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Paste your Path of Building 2 code here" />
        <div className="char-actions">
          <button className="btn" disabled={busy || !code.trim()} onClick={() => void run()}>
            {character ? 'Replace character' : 'Import character'}
          </button>
          {character ? (
            <button className="btn btn-quiet" onClick={onClear}>
              Forget character
            </button>
          ) : null}
        </div>
        {message ? (
          <p role="status" className={message.ok ? 'msg-ok' : 'msg-bad'}>
            {message.text}
          </p>
        ) : null}
      </section>
      {character ? (
        <section className="card">
          <h3>
            {character.className}, level {character.level}
            {character.ascendancy ? `, ${character.ascendancy}` : ''}
          </h3>
          <BuildBanner character={character} line />
          <table className="char-table">
            <tbody>
              {STAT_LABELS.filter(([k]) => k in character.stats).map(([k, label]) => (
                <tr key={k}>
                  <th scope="row">{label}</th>
                  <td>{Math.round(character.stats[k]).toLocaleString('en-US')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="soon">
            These are the numbers Path of Building 2 saved in the code. If a row is missing, calculate the build in Path of Building 2 and export again.
          </p>
        </section>
      ) : null}
    </div>
  );
}
