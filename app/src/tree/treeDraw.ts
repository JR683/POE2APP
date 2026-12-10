// P08d1: draws the passive tree on a 2D canvas context and loads its pictures. Pure maths lives in treeLib.ts; TreeMap.tsx owns the canvas and the events.
import type { TreeData } from '../treeDataLib';
import { CENTRE, CENTRE_ART_URL, centrePlan, drawMode, edgeArc, isOn, labelPlan, nodeRadius, nodeSprite, pixelRatio, treeFileUrl } from './treeLib';
import type { Prepared, View } from './treeLib';

export interface TreeImages { icons: HTMLImageElement | null; off: HTMLImageElement | null; frames: HTMLImageElement | null; circle: HTMLImageElement | null; centre: HTMLImageElement | null }
export const NO_IMAGES: TreeImages = { icons: null, off: null, frames: null, circle: null, centre: null };

function loadOne(url: string, make: () => HTMLImageElement): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const im = make();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
}
// The four tree pictures (cached by version) and bg-05. One that fails is null: the drawing then uses dots, a plain disc or no ring.
export async function loadTreeImages(version: string, make: () => HTMLImageElement = () => new Image()): Promise<TreeImages> {
  const [icons, off, frames, circle, centre] = await Promise.all([
    loadOne(treeFileUrl('tree/icons.webp', version), make), loadOne(treeFileUrl('tree/icons-off.webp', version), make),
    loadOne(treeFileUrl('tree/frames.webp', version), make), loadOne(treeFileUrl('tree/circle.webp', version), make), loadOne(CENTRE_ART_URL, make),
  ]);
  return { icons, off, frames, circle, centre };
}

// Canvas pixel size for a CSS size (phones capped at 2 pixels per CSS pixel).
export function canvasPixels(w: number, h: number, dpr: number): { width: number; height: number; ratio: number } {
  const ratio = pixelRatio(dpr, w);
  return { width: Math.round(w * ratio), height: Math.round(h * ratio), ratio };
}

export interface DrawState { hits: ReadonlySet<number>; selected: number | null; fast?: boolean } // fast: a finger is moving the map, so skip the faint connections and names
export interface DrawStats { sprites: number; dots: number }

export function drawTree(g: CanvasRenderingContext2D, tree: TreeData, p: Prepared, v: View, size: { w: number; h: number; dpr: number }, imgs: TreeImages, state: DrawState): DrawStats {
  const { w, h } = size;
  const ratio = pixelRatio(size.dpr, w);
  const stats: DrawStats = { sprites: 0, dots: 0 };
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  const bg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  bg.addColorStop(0, '#11172e');
  bg.addColorStop(1, '#070a16');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.setTransform(ratio * v.s, 0, 0, ratio * v.s, ratio * v.x, ratio * v.y);
  const px = 1 / v.s;
  const c = centrePlan(imgs.centre?.naturalWidth ?? 0, imgs.centre?.naturalHeight ?? 0);
  g.fillStyle = CENTRE.discFill;
  g.beginPath();
  g.arc(0, 0, c.disc, 0, Math.PI * 2);
  g.fill();
  if (imgs.centre && c.fit) {
    g.save();
    g.beginPath();
    g.arc(0, 0, c.radius, 0, Math.PI * 2);
    g.clip();
    g.drawImage(imgs.centre, c.fit.x, c.fit.y, c.fit.w, c.fit.h);
    g.fillStyle = c.shade;
    g.fillRect(-c.radius, -c.radius, c.radius * 2, c.radius * 2);
    const fade = g.createRadialGradient(0, 0, c.fadeFrom, 0, 0, c.radius);
    fade.addColorStop(0, CENTRE.clear);
    fade.addColorStop(1, CENTRE.edge);
    g.fillStyle = fade;
    g.fillRect(-c.radius, -c.radius, c.radius * 2, c.radius * 2);
    g.restore();
  }
  if (imgs.circle) g.drawImage(imgs.circle, c.ring[0], c.ring[1], c.ring[2], c.ring[3]);
  // Connections: all first, then the allocated path in gold over a soft glow.
  for (const pass of state.fast ? [1] : [0, 1]) {
    g.beginPath();
    for (const e of p.edges) {
      if ((pass === 1) !== (p.alloc.has(e.a) && p.alloc.has(e.b))) continue;
      const A = p.nodes.get(e.a), B = p.nodes.get(e.b);
      if (!A || !B) continue;
      g.moveTo(A.x, A.y);
      if (e.ox === undefined || e.oy === undefined) { g.lineTo(B.x, B.y); continue; }
      const arc = edgeArc(A, B, e.ox, e.oy);
      g.arc(e.ox, e.oy, arc.r, arc.from, arc.to, arc.ccw);
    }
    const lw = Math.max(pass ? 14 : 9, (pass ? 3 : 1.4) * px);
    if (pass) { g.strokeStyle = 'rgba(240,190,90,0.22)'; g.lineWidth = lw * 3.2; g.stroke(); }
    g.strokeStyle = pass ? '#e2b85c' : '#2f3a60';
    g.lineWidth = lw;
    g.stroke();
  }
  // Nodes inside the view only.
  const ready = !!(imgs.frames && imgs.icons && imgs.off);
  const x0 = -v.x / v.s - 120, y0 = -v.y / v.s - 120, x1 = (w - v.x) / v.s + 120, y1 = (h - v.y) / v.s + 120;
  g.imageSmoothingQuality = 'high';
  for (const n of p.nodes.values()) {
    if (n.k === 'c' || n.k === 'm' || n.x < x0 || n.x > x1 || n.y < y0 || n.y > y1) continue;
    const on = isOn(p, n), r = nodeRadius(n);
    const sp = ready ? nodeSprite(tree, p, n) : null;
    const mode = drawMode(n, on, v.s, ready, !!sp);
    if (mode === 'skip') continue;
    if (mode === 'sprite' && sp && imgs.frames && imgs.icons && imgs.off) {
      const f = sp.frame, fb = sp.frameBox;
      g.drawImage(imgs.frames, f[0], f[1], f[2], f[3], fb[0], fb[1], fb[2], fb[3]);
      if (sp.icon && sp.iconBox) {
        const i = sp.icon, ib = sp.iconBox;
        g.drawImage(sp.sheet === 'icons' ? imgs.icons : imgs.off, i[0], i[1], i[2], i[3], ib[0], ib[1], ib[2], ib[3]);
      }
      stats.sprites++;
    } else {
      g.beginPath();
      g.arc(n.x, n.y, Math.max(r * 0.8, 3 * px), 0, Math.PI * 2);
      g.fillStyle = on ? (n.k === 'n' || n.k === 'k' || n.k === 'A' ? '#f3d27a' : '#c99a45') : n.k === 'n' || n.k === 'k' ? '#6b5a38' : n.asc ? '#5b4a98' : '#27315a';
      g.fill();
      stats.dots++;
    }
    for (const [show, gap, colour] of [[state.hits.has(n.id), 18, '#4fd1e8'], [n.id === state.selected, 34, '#ffffff']] as const) {
      if (!show) continue;
      g.beginPath();
      g.arc(n.x, n.y, r + Math.max(gap, (gap / 3.6) * px), 0, Math.PI * 2);
      g.strokeStyle = colour;
      g.lineWidth = Math.max(10, 2.5 * px);
      g.stroke();
    }
  }
  // Names, in screen pixels.
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.font = '600 12px "Cormorant Garamond", Georgia, serif';
  g.textAlign = 'center';
  g.lineJoin = 'round';
  for (const l of state.fast ? [] : labelPlan(p, v, w, h)) {
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(5,7,16,0.9)';
    g.strokeText(l.text, l.x, l.y);
    g.fillStyle = l.on ? '#f3e6c4' : '#9aa2c4';
    g.fillText(l.text, l.x, l.y);
  }
  return stats;
}
