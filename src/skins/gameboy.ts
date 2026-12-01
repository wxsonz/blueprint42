// "Game Boy" — four shades of green and nothing else: pixel-snapped boxes,
// dithered shadows, belts of dots, and a blinking ▶ on whatever runs.
import { makeSkin, countBadge, type Theme } from './kit';
import type { Dc, Rect } from './types';
import { fitText, Walk } from './util';
import { fieldTag, lightLamp } from './looks';

// the DMG palette, darkest to lightest
const C0 = '#0f380f';
const C1 = '#306230';
const C2 = '#8bac0f';
const C3 = '#9bbc0f';

// a 50% checker, for shadows. `cover`: an opaque box drawn over it next,
// whose inside is skipped (the squares a card hides were thousands a frame);
// squares within a pixel of its edge are kept, for its antialiased border.
function dither(dc: Dc, r: Rect, color: string, cover?: Rect): void {
  const g = dc.g;
  const s = Math.max(1, Math.round(2 * Math.min(1.5, dc.z)));
  g.fillStyle = color;
  const x0 = Math.round(r.x);
  const y0 = Math.round(r.y);
  // whole-pixel squares, one path per every other row: within one no two
  // touch, so it's the same pixels as a fill each (neighbouring rows meet at
  // corners, which one path would antialias differently)
  for (let odd = 0; odd < 2; odd++) {
    g.beginPath();
    for (let y = y0 + odd * s; y < r.y + r.h; y += s * 2) {
      const row = !!cover && y >= cover.y + 1 && y + s <= cover.y + cover.h - 1;
      for (let x = x0 + (odd ? s : 0); x < r.x + r.w; x += s * 2) {
        if (row && x >= cover!.x + 1 && x + s <= cover!.x + cover!.w - 1) continue; // under the box
        g.rect(x, y, s, s);
      }
    }
    g.fill();
  }
}

export const gameboyTheme: Theme = {
  id: 'gameboy',
  name: 'Game Boy',
  blurb: 'four shades of green, pixel by pixel',
  radius: 0,
  pixel: true,
  upper: true,
  spotlight: 'rgba(15,56,15,0.55)',
  // Press Start 2P for titles only: below 13px it shrinks to unreadable, so
  // small labels use VT323 (tall and narrow, ~1.35× to match a sans)
  ui: (px) => (px >= 13 ? `${Math.round(px * 0.62)}px "Press Start 2P", monospace` : `${Math.round(px * 1.35)}px VT323, monospace`),
  mono: (px) => `${Math.round(px * 1.35)}px VT323, monospace`,
  p: {
    bg: C3, card: C2, panel: C3, line: C0,
    fg: C0, dim: C1, faint: '#6f8f22', accent: C0, ptr: C1, ret: C0, wait: C1, err: C0,
    param: C1, cell: C2, track: C3,
  },
  pulseColor: 'rgba(15,56,15,0.55)',

  card(dc, r0, o) {
    const g = dc.g;
    const r = { x: Math.round(r0.x), y: Math.round(r0.y), w: Math.round(r0.w), h: Math.round(r0.h) };
    const b = Math.max(1, Math.round(2 * Math.min(1.5, dc.z)));
    if (o.kind === 'wall') {
      g.fillStyle = o.stroke;
      for (let x = r.x; x < r.x + r.w; x += b * 3) (g.fillRect(x, r.y, b, b), g.fillRect(x, r.y + r.h - b, b, b));
      for (let y = r.y; y < r.y + r.h; y += b * 3) (g.fillRect(r.x, y, b, b), g.fillRect(r.x + r.w - b, y, b, b));
      return;
    }
    const fill = o.fill === 'transparent' ? C3 : o.glow ? C2 : o.fill;
    if (o.kind !== 'plate' && r.h > 8) dither(dc, { x: r.x + b * 2, y: r.y + b * 2, w: r.w, h: r.h }, C1, /^#[0-9a-f]{6}$/i.test(fill) ? r : undefined);
    g.fillStyle = fill;
    g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = o.stroke;
    g.fillRect(r.x, r.y, r.w, b);
    g.fillRect(r.x, r.y + r.h - b, r.w, b);
    g.fillRect(r.x, r.y, b, r.h);
    g.fillRect(r.x + r.w - b, r.y, b, r.h);
    // the one that runs gets a dark title bar
    if (o.glow && o.kind === 'node') g.fillRect(r.x, r.y, r.w, Math.max(b * 3, Math.round(r.h * 0.07)));
  },

  background(dc, camX, camY) {
    const g = dc.g;
    g.fillStyle = C3;
    g.fillRect(0, 0, dc.vw, dc.vh);
    if (dc.cs < 12) return;
    g.fillStyle = C2;
    const s = Math.max(1, Math.round(dc.z * 1.5));
    // one path, one fill: the dots never overlap, so it's the same pixels as
    // a fill each (thousands a frame)
    g.beginPath();
    for (let x = Math.floor(camX); x < camX + dc.vw / dc.cs + 1; x++) {
      for (let y = Math.floor(camY); y < camY + dc.vh / dc.cs + 1; y++) g.rect(Math.round((x - camX) * dc.cs), Math.round((y - camY) * dc.cs), s, s);
    }
    g.fill();
  },

  // Belts are dotted paths; the dots march when a call is live.
  belt(dc, pts, o, t) {
    const g = dc.g;
    const w = new Walk(pts);
    const s = Math.max(2, Math.round(3 * Math.min(1.5, dc.z)));
    // idle: single dark dots; hovered: a solid line; selected: a solid line
    // with a lighter rim. Live: a two-pixel line of the four shades in
    // rising order, so every run of them points the data's way (lightest
    // behind, darkest ahead), stepping like a sprite animation, never smoothly.
    const n = Math.floor(w.length / s);
    const seq = [C2, C1, C0, C0];
    const shift = Math.floor(dc.time * 8);
    const at = (i: number) => w.at(Math.min(w.length, i * s + s / 2));
    for (let i = 0; i < n; i++) {
      const a = at(i);
      const x = Math.round(a.x - s / 2), y = Math.round(a.y - s / 2);
      if (o.live) {
        const ti = o.dir < 0 ? n - 1 - i : i;
        g.fillStyle = seq[(((ti - shift) % 4) + 4) % 4];
        const k = Math.round(s / 2);
        g.fillRect(x - Math.abs(a.dy) * k, y - Math.abs(a.dx) * k, s + Math.abs(a.dy) * 2 * k, s + Math.abs(a.dx) * 2 * k);
      } else if (o.selected) {
        g.fillStyle = C1;
        g.fillRect(x - Math.abs(a.dy) * s, y - Math.abs(a.dx) * s, s + Math.abs(a.dy) * 2 * s, s + Math.abs(a.dx) * 2 * s);
        g.fillStyle = C0;
        g.fillRect(x, y, s, s);
      } else if (o.hovered || i % 2 === 0) {
        g.fillStyle = o.hovered ? C0 : C1;
        g.fillRect(x, y, s, s);
      }
    }
    const e = w.at(w.length);
    // a pixel arrow
    g.fillStyle = o.live ? C0 : C1;
    for (let k = 0; k < 3; k++) {
      const bx = e.x - e.dx * s * k, by = e.y - e.dy * s * k;
      g.fillRect(Math.round(bx - e.dy * s * k - s / 2), Math.round(by + e.dx * s * k - s / 2), s, s);
      g.fillRect(Math.round(bx + e.dy * s * k - s / 2), Math.round(by - e.dx * s * k - s / 2), s, s);
    }
    countBadge(dc, pts, o, t);
  },

  nodeDecor(dc, r, n) {
    if (n.state !== 'running' || Math.floor(dc.time * 2.5) % 2) return;
    const g = dc.g;
    g.fillStyle = C0;
    g.font = `${Math.max(6, Math.round(9 * dc.z))}px "Press Start 2P", monospace`;
    g.textAlign = 'right';
    g.textBaseline = 'top';
    g.fillText('▶', Math.round(r.x + r.w - 6 * dc.z), Math.round(r.y + r.h * 0.42));
  },
};

// The newer pictures in the DMG's four greens: capacity is a game's HP bar
// (pixel blocks in a double-ruled box), a pointer's address a dialogue box
// (light, a dark rule, a square marker), the IN dock's state a square pixel
// light: darkest green when lit, an empty square while idle.
Object.assign(gameboyTheme, { ptrTags: true, plateShapes: true, capacity: true, normMarks: true, stderr: true, shelves: true }, {
  look: {
    cap: {
      w: (s: number) => s * 4.4,
      h: (s: number) => Math.max(6, Math.round(s * 0.9)),
      draw(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: { used: number; max: number }) {
        x = Math.round(x); w = Math.round(w); h = Math.round(h);
        const top = Math.round(y - h / 2);
        g.fillStyle = C0; g.fillRect(x, top, w, h);
        g.fillStyle = C3; g.fillRect(x + 1, top + 1, w - 2, h - 2);
        const n = Math.min(10, c.max);
        const seg = (w - 4) / n;
        const lit = c.used > c.max ? n : Math.round((n * c.used) / c.max);
        for (let k = 0; k < n; k++) {
          g.fillStyle = k < lit ? (c.used >= c.max ? C0 : C1) : C2;
          g.fillRect(Math.round(x + 2 + k * seg), top + 2, Math.max(1, Math.round(seg) - 1), h - 4);
        }
      },
    },
    tag: fieldTag((g, x, top, w, h) => {
      x = Math.round(x); top = Math.round(top); w = Math.round(w); h = Math.round(h);
      g.fillStyle = C0; g.fillRect(x, top, w, h);
      g.fillStyle = C3; g.fillRect(x + 1, top + 1, w - 2, h - 2);
      const s = Math.max(2, Math.round(h * 0.3));
      g.fillStyle = C0; g.fillRect(x + Math.round(h * 0.48 - s / 2), top + Math.round(h / 2 - s / 2), s, s);
    }, { dot: 'none', padL: 0.95, ink: C0 }),
    dock: lightLamp((dc, x, y, r, col) => {
      const g = dc.g;
      const s = Math.max(4, Math.round(r * 2.4));
      const X = Math.round(x - s / 2), Y = Math.round(y - s / 2);
      g.fillStyle = C0; g.fillRect(X, Y, s, s);
      if (!col) ((g.fillStyle = C3), g.fillRect(X + 1, Y + 1, s - 2, s - 2));
    }, { size: 2.8 }),
  },
});

// storage as a game's text box: the light screen inside a thick dark rule
// with a thin one inside it, the title on top and a dotted rule under it
gameboyTheme.panel = (dc, r0, head, title, live) => {
  const g = dc.g;
  const r = { x: Math.round(r0.x), y: Math.round(r0.y), w: Math.round(r0.w), h: Math.round(r0.h) };
  const b = Math.max(1, Math.round(2 * Math.min(1.5, dc.z)));
  dither(dc, { x: r.x + b * 2, y: r.y + b * 2, w: r.w, h: r.h }, C1, r);
  g.fillStyle = C3; g.fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle = C0;
  g.fillRect(r.x, r.y, r.w, b); g.fillRect(r.x, r.y + r.h - b, r.w, b); g.fillRect(r.x, r.y, b, r.h); g.fillRect(r.x + r.w - b, r.y, b, r.h);
  g.fillStyle = C1;
  const i = b * 2;
  g.fillRect(r.x + i, r.y + i, r.w - i * 2, 1); g.fillRect(r.x + i, r.y + r.h - i - 1, r.w - i * 2, 1); g.fillRect(r.x + i, r.y + i, 1, r.h - i * 2); g.fillRect(r.x + r.w - i - 1, r.y + i, 1, r.h - i * 2);
  // the corners cut, as the box's tiles draw them
  g.fillStyle = C3;
  for (const [x, y] of [[r.x, r.y], [r.x + r.w - b, r.y], [r.x, r.y + r.h - b], [r.x + r.w - b, r.y + r.h - b]]) g.fillRect(x, y, b, b);
  g.fillStyle = C1;
  const hy = Math.round(head.y + head.h) - 1;
  for (let x = r.x + i + 2; x < r.x + r.w - i - 2; x += 3) g.fillRect(x, hy, 1, 1);
  g.fillStyle = live ? C0 : C1;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(fitText(g, title.toUpperCase(), gameboyTheme.ui, Math.max(7, 11 * dc.z), r.x + r.w - head.x - 26 * dc.z, 6), Math.round(head.x + 7 * dc.z), Math.round(head.y + head.h / 2) + 1);
  if (live) g.fillText('▶', Math.round(r.x + r.w - 12 * dc.z), Math.round(head.y + head.h / 2) + 1);
};

export const gameboy = makeSkin(gameboyTheme);
