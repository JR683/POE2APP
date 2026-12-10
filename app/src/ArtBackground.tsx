import { useEffect, useState } from 'react';
import { artUrl } from './backgroundLib';

// The new picture loads in the hidden layer, then the two layers cross-fade.
export default function ArtBackground({ art, on, upcoming }: { art: number; on: boolean; upcoming: number | null }) {
  const [layers, setLayers] = useState<[number, number]>([art, art]);
  const [front, setFront] = useState<0 | 1>(0);
  useEffect(() => {
    if (!on || layers[front] === art) return;
    let alive = true;
    const back = front === 0 ? 1 : 0;
    const img = new Image();
    const swap = () => {
      if (!alive) return;
      setLayers((l) => (back === 0 ? [art, l[1]] : [l[0], art]));
      setFront(back);
    };
    img.onload = swap;
    img.onerror = swap;
    img.src = artUrl(art);
    return () => {
      alive = false;
    };
  }, [art, on]);
  useEffect(() => {
    if (!on || upcoming === null) return;
    const t = setTimeout(() => {
      new Image().src = artUrl(upcoming);
    }, 1500);
    return () => clearTimeout(t);
  }, [upcoming, on]);
  if (!on) return null;
  return (
    <div className="art-bg" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className={front === i ? 'art-layer on' : 'art-layer'} style={{ backgroundImage: `url(${artUrl(layers[i])})` }} />
      ))}
      {[0, 1].map((i) => (
        <img key={i} className={front === i ? 'art-pic on' : 'art-pic'} src={artUrl(layers[i])} alt="" />
      ))}
      <div className="art-scrim" />
    </div>
  );
}
