// Small builders for a skin's `Look` (kit.ts) from the parts it already has:
// the capacity as its own progress bar, a pointer's tag as its own text
// field or token, the IN dock's lamp as its own light. Each skin passes in
// its own drawing; these only fit it to the shape the engine asks for.
import type { CapLook, TagLook } from './util';
import type { Dc, DockInfo, Rect } from './types';
import type { PanelLamp } from './storage';
import { rrect } from './util';

// a Dc for a part drawn at a size of the engine's choosing: `z` scales the
// part's own proportions (a progress bar drawn as if `unit` px tall)
const dcOf = (g: CanvasRenderingContext2D, z: number): Dc => ({ g, z, cs: 40 * z, time: 0, vw: 0, vh: 0 });

// The Norm's capacity as the skin's progress bar, full at the limit. Past it
// the bar stays full and is ringed in the error colour (norminette rejects it).
export function progressCap(progress: (dc: Dc, r: Rect, fill: number, anim: boolean) => void, o: { unit?: number; w?: number; h?: number } = {}): CapLook {
  return {
    w: (s) => s * (o.w ?? 4.6),
    h: (s) => Math.max(5, s * (o.h ?? 1)),
    draw(g, x, y, w, h, c, col) {
      g.save();
      // (just short of 1: a bar that animates once complete, as System 7's, would draw its sweep)
      progress(dcOf(g, h / (o.unit ?? 14)), { x, y: y - h / 2, w, h }, Math.min(0.9999, c.used / c.max), false);
      g.restore();
      if (c.used > c.max) {
        g.strokeStyle = col;
        g.lineWidth = 1.5;
        g.strokeRect(x - 1, y - h / 2 - 1, w + 2, h + 2);
      }
    },
  };
}

// A pointer's address tag as the skin's own field (or token): `field` draws
// the plate; a socket dot on its left in the pointer's colour says "an
// address", as on every skin's tag. `ink`: the text's colour, when the field
// needs its own (white on a dark token).
export function fieldTag(field: (g: CanvasRenderingContext2D, x: number, top: number, w: number, h: number, col: string) => void, o: { ink?: string; dot?: 'dot' | 'ring' | 'none'; padL?: number } = {}): TagLook {
  const dot = o.dot ?? 'dot';
  return {
    padL: (h) => h * (o.padL ?? (dot === 'none' ? 0.45 : 1.0)),
    padR: (h) => h * 0.4,
    draw(g, x, top, w, h, col) {
      field(g, x, top, w, h, col);
      if (dot !== 'none') {
        const r = h * 0.15;
        g.beginPath();
        g.arc(x + h * 0.48, top + h / 2, r, 0, Math.PI * 2);
        if (dot === 'ring') ((g.strokeStyle = o.ink ?? col), (g.lineWidth = Math.max(1, h * 0.09)), g.stroke());
        else ((g.fillStyle = o.ink ?? col), g.fill());
      }
      return o.ink;
    },
  };
}

// The IN dock's lamp as the skin's own light, at the head's left: `light`
// draws it centred on (x, y) with radius r, lit in `col` or off (null).
export function lightLamp(light: (dc: Dc, x: number, y: number, r: number, col: string | null, s: DockInfo['state']) => void, o: { inset?: number; run?: string; size?: number } = {}): PanelLamp {
  return {
    inset: o.inset ?? 16,
    run: o.run,
    lamp(dc, r, head, s) {
      const lit = s.state !== 'idle' && !s.stale;
      light(dc, r.x + (o.inset ?? 16) * dc.z * 0.55, head.y + head.h / 2, Math.max(1.8, (o.size ?? 3.6) * dc.z), lit ? s.col : null, s.state);
    },
  };
}

// a rounded field, filled and edged (most eras' plain text field)
export function plainField(fill: string, edge: string | null, radius: number | ((h: number) => number), lw = 1) {
  return (g: CanvasRenderingContext2D, x: number, top: number, w: number, h: number, col: string) => {
    rrect(g, x + 0.5, top + 0.5, w - 1, h - 1, typeof radius === 'number' ? radius : radius(h));
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = edge ?? col;
    g.lineWidth = lw;
    g.stroke();
  };
}

// A storage panel drawn as the era's list view (Explorer's details view, the
// Finder's list, iTunes' table): a body, a header band with the pool's name
// and a column divider at the middle (the rows are name | value), a rule
// under it, and stripes on alternate rows where the era had them.
export interface ListLook {
  body: string;
  edge: string | null;
  radius?: number; // px at zoom 1
  head(g: CanvasRenderingContext2D, r: Rect, live: boolean): void; // the header band (clipped to the body)
  rule?: string; // the line under the header
  sep?: string; // the column divider in the header
  stripe?: string; // every other row
  ink: (live: boolean) => string; // the title
  font: (px: number, w?: number) => string;
  size?: number; // title px at zoom 1
  weight?: number;
  titleCase?: 'title' | 'upper' | 'lower' | 'asis';
  shadow?: (dc: Dc, r: Rect) => void; // under the body
  after?: (dc: Dc, r: Rect, head: Rect, live: boolean) => void; // a last touch over it all
}
export function caseOf(s: string, c: ListLook['titleCase']): string {
  if (c === 'upper') return s.toUpperCase();
  if (c === 'lower') return s.toLowerCase();
  if (c === 'title') return s.toLowerCase().replace(/^./, (x) => x.toUpperCase()).replace(/\bin\b/, 'In');
  return s;
}
export function listPanel(L: ListLook, slot: number) {
  return (dc: Dc, r: Rect, head: Rect, title: string, live: boolean): void => {
    const g = dc.g;
    const rad = L.radius ? Math.max(1, L.radius * dc.z) : 0;
    L.shadow?.(dc, r);
    rrect(g, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, rad);
    g.fillStyle = L.body;
    g.fill();
    g.save();
    g.clip();
    const band = { x: r.x, y: head.y, w: r.w, h: head.h };
    L.head(g, band, live);
    if (L.stripe) {
      g.fillStyle = L.stripe;
      const row = slot * dc.z;
      for (let y = head.y + head.h + row; y < r.y + r.h; y += row * 2) g.fillRect(r.x, y, r.w, row);
    }
    if (L.rule) ((g.fillStyle = L.rule), g.fillRect(r.x, head.y + head.h - 1, r.w, 1));
    // the title: up to the column divider, or (a long one, then no divider)
    // to what the capacity at the head's right leaves
    const fs = Math.max(6, (L.size ?? 10.5) * dc.z);
    g.font = L.font(fs, L.weight ?? 400);
    const t = caseOf(title, L.titleCase);
    const half = r.x + r.w * 0.5 - head.x - 10 * dc.z;
    const long = g.measureText(t).width > half;
    if (L.sep && !long) ((g.fillStyle = L.sep), g.fillRect(Math.round(r.x + r.w * 0.5), head.y + head.h * 0.2, 1, head.h * 0.6));
    g.restore();
    if (L.edge) {
      rrect(g, r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, rad);
      g.strokeStyle = L.edge;
      g.lineWidth = 1;
      g.stroke();
    }
    g.font = L.font(fs, L.weight ?? 400);
    g.fillStyle = L.ink(live);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    const room = long ? r.x + r.w - head.x - 84 * dc.z : half;
    let s = t;
    while (s.length > 1 && g.measureText(s).width > room) s = s.slice(0, -2) + '…';
    g.fillText(s, head.x + 7 * dc.z, head.y + head.h / 2 + 0.5);
    L.after?.(dc, r, head, live);
  };
}
