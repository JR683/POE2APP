// P08d1: the passive tree canvas. Drag to move, wheel or pinch to zoom, click or tap to pick a node, hover to read one. Drawing is in treeDraw.ts.
import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import type { TreeData } from '../treeDataLib';
import { canvasPixels, drawTree } from './treeDraw';
import type { TreeImages } from './treeDraw';
import { PHONE_MAX_WIDTH, WHEEL_STEP, pickNode, zoomAbout } from './treeLib';
import type { Prepared, View } from './treeLib';

export interface TreeMapProps {
  tree: TreeData; p: Prepared; imgs: TreeImages; view: View | null; onView: (v: View) => void;
  hits: ReadonlySet<number>; selected: number | null; onPick: (id: number | null) => void; onHover: (id: number | null) => void;
  onSize: (w: number, h: number) => void; onKey?: (key: string) => boolean; children?: ReactNode;
}
type Pt = [number, number];
const local = (e: ReactPointerEvent<HTMLCanvasElement>): Pt => {
  const r = e.currentTarget.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
};

export default function TreeMap({ tree, p, imgs, view, onView, hits, selected, onPick, onHover, onSize, onKey, children }: TreeMapProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pts = useRef(new Map<number, Pt>());
  const moved = useRef(false);
  const [fast, setFast] = useState(false);
  const timer = useRef(0);
  const motion = () => {
    setFast(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFast(false), 160);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const c = ref.current;
    if (!c || !view) return;
    const id = requestAnimationFrame(() => {
      const w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
      const size = canvasPixels(w, h, dpr);
      if (c.width !== size.width || c.height !== size.height) { c.width = size.width; c.height = size.height; }
      const g = c.getContext('2d');
      if (g) drawTree(g, tree, p, view, { w, h, dpr }, imgs, { hits, selected, fast: fast && w <= PHONE_MAX_WIDTH });
    });
    return () => cancelAnimationFrame(id);
  });
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    onSize(c.clientWidth, c.clientHeight);
    const ro = new ResizeObserver(() => onSize(c.clientWidth, c.clientHeight));
    ro.observe(c);
    return () => ro.disconnect();
  }, [onSize]);
  useEffect(() => {
    const c = ref.current;
    if (!c || !view) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = c.getBoundingClientRect();
      onView(zoomAbout(view, e.deltaY < 0 ? WHEEL_STEP : 1 / WHEEL_STEP, e.clientX - r.left, e.clientY - r.top));
    };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, [view, onView]);

  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (pts.current.size === 0) moved.current = false;
    pts.current.set(e.pointerId, local(e));
  };
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const q = local(e), prev = pts.current.get(e.pointerId);
    if (!view) return;
    if (!prev) { if (e.pointerType === 'mouse') onHover(pickNode(p, view, q[0], q[1])); return; }
    if (pts.current.size === 2) {
      const other = [...pts.current.entries()].find(([k]) => k !== e.pointerId)?.[1] ?? q;
      const d0 = Math.hypot(prev[0] - other[0], prev[1] - other[1]), d1 = Math.hypot(q[0] - other[0], q[1] - other[1]);
      const m0: Pt = [(prev[0] + other[0]) / 2, (prev[1] + other[1]) / 2], m1: Pt = [(q[0] + other[0]) / 2, (q[1] + other[1]) / 2];
      const z = d0 > 1 && d1 > 1 ? zoomAbout(view, d1 / d0, m0[0], m0[1]) : view;
      moved.current = true;
      motion();
      onView({ s: z.s, x: z.x + m1[0] - m0[0], y: z.y + m1[1] - m0[1] });
    } else {
      const dx = q[0] - prev[0], dy = q[1] - prev[1];
      if (!moved.current && Math.abs(dx) + Math.abs(dy) <= 3) return;
      moved.current = true;
      motion();
      onView({ s: view.s, x: view.x + dx, y: view.y + dy });
    }
    pts.current.set(e.pointerId, q);
  };
  const up = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const q = local(e);
    if (pts.current.size === 1 && !moved.current && view) onPick(pickNode(p, view, q[0], q[1]));
    pts.current.delete(e.pointerId);
  };
  return (
    <div className="tree-map">
      <canvas ref={ref} role="img" aria-label="Passive tree map. Drag to move, scroll or pinch to zoom, click or tap a node to read it." tabIndex={0} onKeyDown={(e) => { if (onKey?.(e.key)) e.preventDefault(); }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={(e) => pts.current.delete(e.pointerId)} onPointerLeave={() => onHover(null)} />
      {children}
    </div>
  );
}
