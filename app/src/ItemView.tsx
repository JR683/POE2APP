import { useEffect, useState } from 'react';
import ItemCard from './ItemCard';
import { loadGameIndex, patchStatus } from './gameDataLib';
import type { GameIndex, ItemBase } from './gameDataLib';
import ItemAdvice from './ItemAdvice';
import { parseItem } from './itemParser';
import ItemVsCard from './ItemVsCard';
import { useDefencePacks } from './DefenceView';
import { loadDefence } from './defenceUi';
import type { Character } from './pobImport';
import type { ItemMod, ParsedItem } from './itemParser';

const KIND_LABEL: Record<ItemMod['kind'], string> = { implicit: 'Implicit', explicit: 'Explicit', enchant: 'Enchant', rune: 'Rune', crafted: 'Crafted', fractured: 'Fractured', desecrated: 'Desecrated' };

function ModLine({ mod }: { mod: ItemMod }) {
  const label = [mod.slot ? (mod.slot === 'prefix' ? 'Prefix' : 'Suffix') : null, mod.kind === 'explicit' ? null : KIND_LABEL[mod.kind]].filter(Boolean).join(' ');
  return (
    <li className="item-mod">
      <span>{mod.text}</span>
      <span className="item-mod-meta">
        {label ? <span className="chip">{label}</span> : null}
        {mod.tier !== null ? <span className="chip">Tier {mod.tier}</span> : null}
        {mod.name ? <span className="chip">{mod.name}</span> : null}
        {mod.roll !== null ? <span className="chip">Roll {Math.round(mod.roll * 100)}%</span> : null}
      </span>
    </li>
  );
}

export function ItemDetails({ item }: { item: ParsedItem }) {
  const groups: [string, ItemMod[]][] = [
    ['Runes and enchants', item.mods.filter((m) => m.kind === 'rune' || m.kind === 'enchant')],
    ['Implicit', item.mods.filter((m) => m.kind === 'implicit')],
    ['Modifiers', item.mods.filter((m) => m.kind !== 'rune' && m.kind !== 'enchant' && m.kind !== 'implicit')],
  ];
  const r = item.requires;
  const req = [r.level ? `Level ${r.level}` : '', r.str ? `${r.str} Str` : '', r.dex ? `${r.dex} Dex` : '', r.int ? `${r.int} Int` : ''].filter(Boolean).join(', ');
  const flags = [item.corrupted ? 'Corrupted' : '', item.unidentified ? 'Unidentified' : '', item.mirrored ? 'Mirrored' : '', item.fractured ? 'Fractured' : ''].filter(Boolean);
  return (
    <ItemCard name={item.name || item.baseType || 'Item'} rarity={item.rarity === 'unknown' ? 'normal' : item.rarity}>
      {item.baseType && item.baseType !== item.name ? <p className="item-base">{item.baseType}</p> : null}
      <p className="item-line">
        {item.rarity.charAt(0).toUpperCase() + item.rarity.slice(1)} {item.itemClass}
        {item.itemLevel ? `, item level ${item.itemLevel}` : ''}
        {item.sockets ? `, ${item.sockets} sockets` : ''}
      </p>
      {item.properties.map((p) => (
        <p key={p.name} className="item-line">{p.name}: {p.value}</p>
      ))}
      {req ? <p className="item-line">Requires {req}</p> : null}
      {item.base ? <p className="item-line">Base found in the game data (drop level {item.base.dropLevel}).</p> : null}
      {groups.map(([title, mods]) =>
        mods.length ? (
          <div key={title}>
            <h4 className="item-group">{title}</h4>
            <ul className="item-mods">
              {mods.map((m, i) => (
                <ModLine key={i} mod={m} />
              ))}
            </ul>
          </div>
        ) : null,
      )}
      {item.grantedSkills.map((s) => (
        <p key={s} className="item-line">Grants skill: {s}</p>
      ))}
      {item.flavour.length ? <p className="item-flavour">{item.flavour.join(' ')}</p> : null}
      {item.affixes ? (
        <p className="item-line">Prefixes {item.affixes.prefix}, suffixes {item.affixes.suffix}</p>
      ) : null}
      {flags.length ? <p className="item-flags">{flags.join(', ')}</p> : null}
    </ItemCard>
  );
}

export default function ItemView({ character = null }: { character?: Character | null }) {
  const set = useDefencePacks();
  const [text, setText] = useState('');
  const [item, setItem] = useState<ParsedItem | null>(null);
  const [error, setError] = useState('');
  const [bases, setBases] = useState<ItemBase[]>([]);
  const [game, setGame] = useState<GameIndex | null>(null);

  useEffect(() => {
    fetch('game/bases.json?ts=' + Date.now(), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { items?: ItemBase[] } | null) => setBases(j && Array.isArray(j.items) ? j.items : []))
      .catch(() => setBases([]));
    loadGameIndex().then(setGame);
  }, []);

  function read() {
    try {
      setItem(parseItem(text, bases));
      setError('');
    } catch (e) {
      setItem(null);
      setError(e instanceof Error ? e.message : 'That item could not be read.');
    }
  }

  return (
    <div className="dash">
      <section className="card char-import">
        <h3>Item Analyzer</h3>
        <p>
          In the game, point at an item and press Ctrl+C. Ctrl+Alt+C also gives modifier tiers. Paste the text here. It is read in this browser only; the app never reads your clipboard or the game by itself.
        </p>
        <textarea aria-label="Item text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste item text here" />
        <div className="char-actions">
          <button className="btn" disabled={!text.trim()} onClick={read}>
            Read item
          </button>
          {text || item ? (
            <button className="btn btn-quiet" onClick={() => { setText(''); setItem(null); setError(''); }}>
              Clear
            </button>
          ) : null}
        </div>
        {error ? (
          <p role="status" className="msg-bad">{error}</p>
        ) : null}
        {item && !item.advanced && item.mods.length ? <p className="item-hint">Tiers are missing. Copy with Ctrl+Alt+C to see them.</p> : null}
      </section>
      {item ? <ItemVsCard item={item} bases={bases} character={character} set={set} packId={loadDefence().packId} /> : null}
      {item ? (
        <section className="card item-result">
          <ItemDetails item={item} />
          {item.baseType && !item.base && bases.length > 0 && game && patchStatus(game.dataPatch, game.currentPatch) === 'older' ? (
            <p className="item-note">Base not found in the item data (patch {game.dataPatch}). The game is on patch {game.currentPatch}, so this base may be new.</p>
          ) : null}
          <ItemAdvice item={item} />
        </section>
      ) : null}
    </div>
  );
}
