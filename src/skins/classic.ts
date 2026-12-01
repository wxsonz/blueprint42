// "Classic" — a late-90s desktop. Functions are windows: the running one has
// the active (navy) title bar, everything else is inactive grey. Statics are
// floppy disks, pointers are links, stale code is "(Not Responding)".
import type { Dc, IconKind, Pt, Rect, Skin } from './types';
import { argLine, arrowHead, baseName, beltMid, bevel, brackets, drawCap, drawRuns, drawTag, fitText, hiddenLines, pastText, platePath, snapRect, strokeLine, tailLines, tailRuns, Walk } from './util';
import { fieldTag, lightLamp, progressCap } from './looks';
import { panelParts } from './storage';
import { drawHeapBar, drawHeapCard, type HeapBarPalette } from './heapbar';
import { drawTypeCard } from './typeshelf';
import { layers } from './belts';
import { genericIcon } from './icons';
import { drawCrate, drawInterior, drawSprite, drawStrip, type SpritePalette } from './sprites';

const FACE = '#c0c0c0';
const HI = '#ffffff';
const LIGHT = '#dfdfdf';
const SHADOW = '#808080';
const DARK = '#000000';
const NAVY = '#000080';
const TEAL = '#008080';
const UI = (px: number, bold = false) => `${bold ? '700 ' : ''}${px}px Tahoma, "DejaVu Sans", Verdana, sans-serif`;
const MONO = (px: number) => `${px}px Cousine, "Liberation Mono", "Courier New", monospace`;

const px = (dc: Dc, v: number, min = 1) => Math.max(min, Math.round(v * dc.z));
const spritePalette: SpritePalette = { body: FACE, edge: DARK, track: HI, cell: '#c8d8fc', text: DARK, muted: SHADOW, accent: NAVY, marker: '#b02020', selection: NAVY, font: (s) => MONO(s), radius: 0, full: '#808000', over: '#b00000', get capLook() { return CAP; } };

function raised(g: CanvasRenderingContext2D, r: Rect): void {
  g.fillStyle = FACE;
  g.fillRect(r.x, r.y, r.w, r.h);
  bevel(g, r, HI, DARK, LIGHT, SHADOW);
}

function sunken(g: CanvasRenderingContext2D, r: Rect, fill: string): void {
  g.fillStyle = fill;
  g.fillRect(r.x, r.y, r.w, r.h);
  bevel(g, r, SHADOW, HI, DARK, LIGHT);
}

function titleBar(dc: Dc, r: Rect, text: string, active: boolean, buttons: boolean): Rect {
  const g = dc.g;
  const grad = g.createLinearGradient(r.x, 0, r.x + r.w, 0);
  grad.addColorStop(0, active ? NAVY : SHADOW);
  grad.addColorStop(1, active ? '#1084d0' : '#b5b5b5');
  g.fillStyle = grad;
  g.fillRect(r.x, r.y, r.w, r.h);
  // program icon
  const is = Math.min(r.h - 4, px(dc, 14));
  const ix = r.x + 2;
  const iy = r.y + (r.h - is) / 2;
  g.fillStyle = HI;
  g.fillRect(ix, iy, is, is);
  g.fillStyle = NAVY;
  g.fillRect(ix, iy, is, Math.max(2, is * 0.25));
  g.strokeStyle = DARK;
  g.lineWidth = 1;
  g.strokeRect(ix + 0.5, iy + 0.5, is - 1, is - 1);
  // buttons
  const bw = px(dc, 16, 8);
  const bh = r.h - 4;
  let right = r.x + r.w - 2;
  if (buttons && r.w > bw * 4) {
    const close = { x: right - bw, y: r.y + 2, w: bw, h: bh };
    raised(g, close);
    g.strokeStyle = DARK;
    g.lineWidth = Math.max(1, 1.5 * dc.z);
    const c = { x: close.x + close.w / 2, y: close.y + close.h / 2 };
    const d = Math.min(bw, bh) * 0.22;
    g.beginPath();
    g.moveTo(c.x - d, c.y - d); g.lineTo(c.x + d, c.y + d);
    g.moveTo(c.x + d, c.y - d); g.lineTo(c.x - d, c.y + d);
    g.stroke();
    right = close.x - 2;
    if (r.w > bw * 7) {
      const min = { x: right - bw, y: r.y + 2, w: bw, h: bh };
      raised(g, min);
      g.fillStyle = DARK;
      g.fillRect(min.x + bw * 0.28, min.y + bh * 0.68, bw * 0.4, Math.max(1, 2 * dc.z));
      right = min.x - 2;
    }
  }
  const tx = ix + is + 4;
  const t = fitText(g, text, (s) => UI(s, true), px(dc, 11, 7), right - tx - 2);
  g.fillStyle = active ? HI : FACE;
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(t, tx, r.y + r.h / 2 + 0.5);
  return { x: tx, y: r.y, w: right - tx, h: r.h };
}

function handles(g: CanvasRenderingContext2D, r: Rect, s: number): void {
  const pts: Pt[] = [
    [r.x, r.y], [r.x + r.w / 2, r.y], [r.x + r.w, r.y],
    [r.x, r.y + r.h / 2], [r.x + r.w, r.y + r.h / 2],
    [r.x, r.y + r.h], [r.x + r.w / 2, r.y + r.h], [r.x + r.w, r.y + r.h],
  ];
  for (const [x, y] of pts) {
    g.fillStyle = NAVY;
    g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  }
}

function focusRect(g: CanvasRenderingContext2D, r: Rect, color = DARK): void {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 1;
  g.setLineDash([1, 1]);
  g.strokeRect(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, Math.round(r.w) - 1, Math.round(r.h) - 1);
  g.restore();
}

function progress(dc: Dc, r: Rect, fill: number, anim: boolean): void {
  const g = dc.g;
  sunken(g, r, FACE);
  const bw = px(dc, 8, 3);
  const gap = Math.max(1, px(dc, 2));
  const inner = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: r.h - 6 };
  const n = Math.floor((inner.w + gap) / (bw + gap));
  let count = Math.round(n * fill);
  if (anim) count = Math.floor((dc.time * 7) % (n + 3));
  g.fillStyle = NAVY;
  for (let i = 0; i < Math.min(count, n); i++) g.fillRect(inner.x + i * (bw + gap), inner.y, bw, inner.h);
}

// The newer pictures from the desktop's own controls: capacity is the navy
// block progress bar in its sunken well, a pointer's address a sunken white
// edit field, the IN dock's state an option button (a radio button: checked
// while it serves a call or waits, in the state's colour).
const CAP = progressCap(progress, { unit: 12, w: 4.8, h: 1.1 });
const TAG = fieldTag((g, x, top, w, h) => sunken(g, snapRect({ x, y: top, w, h }), HI));
const LAMP = lightLamp((dc, x, y, r, col) => {
  const g = dc.g;
  const R = Math.round(r * 1.5);
  x = Math.round(x) + 0.5; y = Math.round(y) + 0.5;
  // the button's well: dark on the top left, light on the bottom right
  g.lineWidth = 1;
  g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fillStyle = HI; g.fill();
  g.beginPath(); g.arc(x, y, R, Math.PI * 0.75, Math.PI * 1.75); g.strokeStyle = SHADOW; g.stroke();
  g.beginPath(); g.arc(x, y, R, Math.PI * 1.75, Math.PI * 2.75); g.strokeStyle = LIGHT; g.stroke();
  g.beginPath(); g.arc(x, y, R - 1, Math.PI * 0.75, Math.PI * 1.75); g.strokeStyle = DARK; g.stroke();
  if (col) ((g.fillStyle = col), g.beginPath(), g.arc(x, y, Math.max(1.5, R * 0.45), 0, Math.PI * 2), g.fill());
}, { size: 3 });
const capOpts = (dc: Dc, faint = SHADOW) => ({ font: (s: number) => UI(s), size: px(dc, 10, 6), faint, full: '#808000', over: '#b00000', track: FACE, look: CAP });
const heapPalette: HeapBarPalette = {
  bar: FACE, card: HI, edge: SHADOW, text: DARK, muted: SHADOW, faint: SHADOW, flow: NAVY, ptr: '#0000ff', err: '#b00000', cell: '#c8d8fc', ui: (s, w = 400) => UI(s, w >= 600), mono: (s) => MONO(s), radius: 0,
};

function floppy(g: CanvasRenderingContext2D, r: Rect, value: string | null, z: number): void {
  const { x, y, w, h } = snapRect(r);
  const cut = w * 0.14;
  g.fillStyle = '#1c1c3c';
  g.beginPath();
  g.moveTo(x, y); g.lineTo(x + w - cut, y); g.lineTo(x + w, y + cut); g.lineTo(x + w, y + h); g.lineTo(x, y + h);
  g.closePath();
  g.fill();
  g.strokeStyle = DARK;
  g.lineWidth = 1;
  g.stroke();
  // shutter
  g.fillStyle = '#a8a8b0';
  g.fillRect(x + w * 0.24, y, w * 0.5, h * 0.34);
  g.fillStyle = '#1c1c3c';
  g.fillRect(x + w * 0.52, y + h * 0.05, w * 0.12, h * 0.24);
  // label
  g.fillStyle = value === null ? '#b8b8b8' : '#f4f4ec';
  g.fillRect(x + w * 0.12, y + h * 0.46, w * 0.76, h * 0.5);
  if (value !== null) {
    g.fillStyle = DARK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const t = fitText(g, value, (s) => UI(s, true), Math.max(7, 11 * z), w * 0.72, 6);
    g.fillText(t, x + w / 2, y + h * 0.72);
  }
}

export const classic: Skin = {
  id: 'classic',
  name: 'Classic',
  blurb: 'a 90s desktop: windows, floppies, marching ants',
  casing: TEAL,
  spotlight: 'rgba(0,40,40,0.62)',
  solidMachines: true,
  capacity: true,
  normMarks: true,
  strip(dc, r, info) { drawStrip(dc, r, info, spritePalette); },
  sprite(dc, r, kind, info) { drawSprite(dc, r, kind, info, spritePalette); },
  crate(dc, x, y, c) { drawCrate(dc, x, y, c, spritePalette); },
  interior(dc, r, i) { drawInterior(dc, r, i, spritePalette); },

  background(dc, camX, camY) {
    const g = dc.g;
    g.fillStyle = TEAL;
    g.fillRect(0, 0, dc.vw, dc.vh);
    if (dc.cs < 16) return;
    // form-designer dot grid
    g.fillStyle = 'rgba(0,0,0,0.28)';
    const x0 = Math.floor(camX);
    const y0 = Math.floor(camY);
    // one path, one fill: the dots never overlap, so it's the same pixels as
    // a fill each (thousands a frame)
    g.beginPath();
    for (let x = x0; x < camX + dc.vw / dc.cs + 1; x++) {
      for (let y = y0; y < camY + dc.vh / dc.cs + 1; y++) {
        g.rect(Math.round((x - camX) * dc.cs), Math.round((y - camY) * dc.cs), 1, 1);
      }
    }
    g.fill();
  },

  belt(dc, pts, o) {
    // Windows 3.1: a raised grey bar (white edge up-left, dark edge
    // down-right, like a button pressed out of the desktop); live, navy blocks
    // run along it like the progress gauge; selected wears the dotted focus
    // rectangle.
    const g = dc.g;
    const w = Math.max(4, Math.round(5 * dc.z));
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    if (o.selected) layers(g, pts, [[w + 8, NAVY]]);
    layers(g, pts, [[w + 2, '#404040']], [1, 1]);
    layers(g, pts, [[w + 2, HI]], [-1, -1]);
    layers(g, pts, [[w + 2, '#808080']], [0, 0]);
    layers(g, pts, [[w, o.hovered || o.selected ? '#dcdcdc' : '#c0c0c0']]);
    const walk = new Walk(pts);
    if (o.live) {
      const blk = Math.max(4, Math.round(6 * dc.z)), gap = Math.max(2, Math.round(2 * dc.z));
      const per = blk + gap;
      const off = (((dc.time * 30 * dc.z * o.dir) % per) + per) % per;
      strokeLine(g, pts, Math.max(2, w - 2), NAVY, [blk, gap], -off);
    }
    const end = walk.at(walk.length);
    arrowHead(g, end.x, end.y, end.dx, end.dy, Math.max(6, 9 * dc.z), o.live ? NAVY : DARK);
    if (o.count > 1) {
      // a tooltip: how many calls this trunk carries
      const [mx, my] = beltMid(pts);
      const fs = px(dc, 11, 7);
      g.font = UI(fs);
      const t = `${o.count} calls`;
      const tw = Math.round(g.measureText(t).width + px(dc, 8));
      const th = Math.round(fs + px(dc, 5));
      const bx = Math.round(mx - tw / 2), by = Math.round(my - th / 2);
      g.fillStyle = '#ffffe1';
      g.fillRect(bx, by, tw, th);
      g.strokeStyle = DARK;
      g.lineWidth = 1;
      g.strokeRect(bx + 0.5, by + 0.5, tw - 1, th - 1);
      g.fillStyle = DARK;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, mx, by + th / 2 + 0.5);
    }
  },

  // A collapsed file is an Explorer window listing its public functions.
  module(dc, r0, m) {
    const g = dc.g;
    const r = snapRect(r0);
    raised(g, r);
    const tb = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: px(dc, 18, 9) };
    titleBar(dc, tb, baseName(m.name), m.state === 'running' || m.state === 'error', true);
    const sh = px(dc, 17, 8);
    const list = { x: r.x + 5, y: tb.y + tb.h + px(dc, 4), w: r.w - 10, h: r.h - tb.h - sh - px(dc, 16) };
    sunken(g, list, HI);
    g.save();
    g.beginPath();
    g.rect(list.x + 2, list.y + 2, list.w - 4, list.h - 4);
    g.clip();
    const rowH = 0.55 * dc.cs;
    const fs = px(dc, 11, 7);
    g.textBaseline = 'middle';
    m.doors.forEach((d, i) => {
      const y = list.y + 3 + i * rowH;
      const ix = list.x + px(dc, 5);
      if (d.live) {
        g.fillStyle = NAVY;
        g.fillRect(ix + px(dc, 12), y + 1, list.w - px(dc, 22), rowH - 2);
      }
      // a little .exe icon per door
      g.fillStyle = d.undeclared ? '#ffff00' : FACE;
      g.fillRect(ix, y + rowH * 0.25, px(dc, 9, 5), rowH * 0.5);
      g.strokeStyle = DARK;
      g.lineWidth = 1;
      g.strokeRect(Math.round(ix) + 0.5, Math.round(y + rowH * 0.25) + 0.5, Math.round(px(dc, 9, 5)) - 1, Math.round(rowH * 0.5) - 1);
      g.fillStyle = d.live ? HI : DARK;
      g.textAlign = 'left';
      g.font = UI(fs);
      g.fillText(fitText(g, d.name + (d.undeclared ? ' (no prototype)' : ''), (s2) => UI(s2), fs, list.w - px(dc, 26), 6), ix + px(dc, 14), y + rowH / 2 + 0.5);
    });
    if (m.more) {
      g.fillStyle = SHADOW;
      g.textAlign = 'left';
      g.fillText(`${m.more} more…`, list.x + px(dc, 19), list.y + 3 + m.doors.length * rowH + rowH / 2);
    }
    g.restore();
    const sy = r.y + r.h - sh - 3;
    const leftW = (r.w - 6) * 0.62;
    const f1 = { x: r.x + 3, y: sy, w: leftW - 2, h: sh };
    const f2 = { x: r.x + 3 + leftW, y: sy, w: r.w - 6 - leftW, h: sh };
    for (const f of [f1, f2]) bevel(g, f, SHADOW, HI);
    g.font = UI(px(dc, 10, 6));
    g.fillStyle = m.state === 'error' ? '#b00000' : DARK;
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    const left = m.state === 'running' ? `Running ${m.running ?? ''}` : m.state === 'waiting' ? `Waiting in ${m.running ?? ''}` : m.state === 'error' ? 'Illegal operation' : `${m.fns} function${m.fns === 1 ? '' : 's'}`;
    g.fillText(fitText(g, left, (s2) => UI(s2), px(dc, 10, 6), f1.w - 6), f1.x + 3, f1.y + sh / 2 + 0.5);
    const right = m.depth > 1 ? `×${m.depth}` : m.pinned ? 'pinned' : '';
    // the Norm's 5 definitions, in the status bar's right field
    const capW = m.cap ? drawCap(g, { ...m.cap, unit: 'fns' }, f2.x + f2.w - 4, f2.y + sh / 2 + 0.5, capOpts(dc, DARK)) : 0;
    g.textAlign = 'left';
    g.fillStyle = DARK;
    if (right) g.fillText(fitText(g, right, (s2) => UI(s2), px(dc, 10, 6), f2.w - 10 - capW), f2.x + 3, f2.y + sh / 2 + 0.5);
    const pw = px(dc, 4, 2);
    const ph = (ys: number[]) => Math.min(px(dc, 12, 5), ys.length > 1 ? (ys[1] - ys[0]) * 0.7 : 99);
    for (const y of m.inPorts) raised(g, { x: r.x - pw, y: Math.round(y - ph(m.inPorts) / 2), w: pw, h: Math.round(ph(m.inPorts)) });
    for (const y of m.outPorts) raised(g, { x: r.x + r.w, y: Math.round(y - ph(m.outPorts) / 2), w: pw, h: Math.round(ph(m.outPorts)) });
    if (m.hovered && !m.selected) focusRect(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 });
    if (m.selected) handles(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, px(dc, 6, 4));
  },

  // An open file is a group box with a caption.
  wall(dc, r0, w) {
    const g = dc.g;
    const r = snapRect(r0);
    // a real window: raised frame, a title bar across the whole top, and a
    // client area — gray for a machine, the dark app workspace for a file
    // (an MDI parent holding its functions' windows)
    raised(g, r);
    const h = snapRect(w.head);
    if (h.h <= 0) return;
    const th = Math.min(h.h - 6, px(dc, 20, 10));
    const tb = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: th };
    const client = { x: r.x + 3, y: tb.y + th + 2, w: r.w - 6, h: r.h - th - 8 };
    if (w.kind === 'module') sunken(g, client, SHADOW);
    const title = `${w.name}${w.note ? ` - ${w.note[0].toUpperCase()}${w.note.slice(1)}` : ''}${w.pinned ? ' (pinned)' : ''}`;
    const room = titleBar(dc, tb, title, w.live, true);
    if (w.cap) {
      // the Norm's 5 definitions on a status field at the client's top right
      g.font = UI(px(dc, 10, 6));
      const tw = g.measureText(`${w.cap.used}/${w.cap.max} functions`).width + CAP.w!(px(dc, 10, 6), w.cap) + px(dc, 16);
      const f = snapRect({ x: room.x + room.w - tw, y: tb.y + th + 3, w: tw, h: px(dc, 16, 8) });
      if (f.x > room.x) {
        sunken(g, f, FACE);
        drawCap(g, { ...w.cap, unit: 'functions' }, f.x + f.w - 4, f.y + f.h / 2 + 0.5, capOpts(dc, DARK));
      }
    }
    if (w.hovered && !w.selected) focusRect(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, HI);
    if (w.selected) handles(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, px(dc, 6, 4));
  },

  // Focus: a yellow-and-black "look here" frame with marching ants.
  attention(dc, r, a) {
    const g = dc.g;
    const o = 5 + 12 * (1 - a);
    g.save();
    g.globalAlpha = Math.min(1, a * 1.3);
    g.lineWidth = Math.max(2, 3 * dc.z);
    g.strokeStyle = DARK;
    g.strokeRect(Math.round(r.x - o) + 0.5, Math.round(r.y - o) + 0.5, Math.round(r.w + 2 * o), Math.round(r.h + 2 * o));
    g.strokeStyle = '#ffff00';
    g.setLineDash([6, 6]);
    g.lineDashOffset = -dc.time * 30;
    g.strokeRect(Math.round(r.x - o) + 0.5, Math.round(r.y - o) + 0.5, Math.round(r.w + 2 * o), Math.round(r.h + 2 * o));
    g.setLineDash([]);
    g.strokeStyle = NAVY;
    brackets(g, r, o + 5, Math.max(8, 14 * dc.z));
    g.restore();
  },

  door(dc, [x, y], vertical, live) {
    const g = dc.g;
    const L = px(dc, 14, 8);
    const T = px(dc, 7, 4);
    const r = snapRect(vertical ? { x: x - T / 2, y: y - L / 2, w: T, h: L } : { x: x - L / 2, y: y - T / 2, w: L, h: T });
    raised(g, r);
    g.fillStyle = live ? NAVY : SHADOW;
    g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  },

  node(dc, r0, n) {
    const g = dc.g;
    const r = snapRect(r0);
    raised(g, r);
    const tb = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: px(dc, 18, 9) };
    const title = n.stale ? `${n.name} (Not Responding)` : n.name;
    const tRect = titleBar(dc, tb, title, n.state === 'running' || n.state === 'error', true);
    if (n.editing) focusRect(g, { x: tRect.x - 2, y: tb.y + 1, w: Math.min(tRect.w, g.measureText(title).width + 4), h: tb.h - 2 }, '#ffff00');

    const pad = px(dc, 7, 3);
    const cx = r.x + pad;
    let cy = tb.y + tb.h + px(dc, 7);
    const fs = px(dc, 11, 7);
    g.font = UI(fs);
    g.fillStyle = n.stale ? SHADOW : DARK;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    const status =
      n.stale ? 'Not responding' :
      n.state === 'running' ? 'Running...' :
      n.state === 'waiting' ? `Waiting for ${n.waitingOn ?? '...'}` :
      n.state === 'error' ? 'Illegal operation' : 'Ready';
    let sx = cx;
    if (n.state === 'error') {
      const ir = fs * 0.6;
      g.fillStyle = '#ff0000';
      g.beginPath(); g.arc(cx + ir, cy + ir, ir, 0, Math.PI * 2); g.fill();
      g.strokeStyle = HI;
      g.lineWidth = Math.max(1, 1.4 * dc.z);
      g.beginPath();
      g.moveTo(cx + ir * 0.55, cy + ir * 0.55); g.lineTo(cx + ir * 1.45, cy + ir * 1.45);
      g.moveTo(cx + ir * 1.45, cy + ir * 0.55); g.lineTo(cx + ir * 0.55, cy + ir * 1.45);
      g.stroke();
      sx += ir * 2 + 4;
      g.fillStyle = DARK;
    }
    g.fillText(fitText(g, status, (s) => UI(s), fs, r.x + r.w - pad - sx), sx, cy);
    cy += fs + px(dc, 6);
    progress(dc, { x: cx, y: cy, w: r.w - pad * 2, h: px(dc, 16, 7) }, n.state === 'waiting' ? 0.45 : 0, n.state === 'running');

    // status bar
    const sh = px(dc, 17, 8);
    const sy = r.y + r.h - sh - 3;
    const leftW = (r.w - 6) * 0.62;
    const f1 = { x: r.x + 3, y: sy, w: leftW - 2, h: sh };
    const f2 = { x: r.x + 3 + leftW, y: sy, w: r.w - 6 - leftW, h: sh };
    for (const f of [f1, f2]) bevel(g, f, SHADOW, HI);
    g.font = UI(px(dc, 10, 6));
    g.fillStyle = DARK;
    g.textBaseline = 'middle';
    const left = `${n.params} param${n.params === 1 ? '' : 's'}${n.isStatic ? ' · static' : ''}`;
    g.fillText(fitText(g, left, (s) => UI(s), px(dc, 10, 6), f1.w - 6), f1.x + 3, f1.y + sh / 2 + 0.5);
    const right = n.frames > 1 ? `×${n.frames}` : n.pinned ? 'pinned' : '';
    if (right) g.fillText(fitText(g, right, (s) => UI(s), px(dc, 10, 6), f2.w - 6), f2.x + 3, f2.y + sh / 2 + 0.5);

    // ports, one per call
    const pw = px(dc, 4, 2);
    const ph = (ys: number[]) => Math.min(px(dc, 12, 5), ys.length > 1 ? (ys[1] - ys[0]) * 0.7 : 99);
    for (const y of n.inPorts) raised(g, { x: r.x - pw, y: Math.round(y - ph(n.inPorts) / 2), w: pw, h: Math.round(ph(n.inPorts)) });
    for (const y of n.outPorts) raised(g, { x: r.x + r.w, y: Math.round(y - ph(n.outPorts) / 2), w: pw, h: Math.round(ph(n.outPorts)) });

    if (n.stale) {
      g.fillStyle = 'rgba(192,192,192,0.45)';
      g.fillRect(r.x + 3, tb.y + tb.h, r.w - 6, r.h - tb.h - 6);
    }
    if (n.hovered && !n.selected) focusRect(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 });
    if (n.selected) handles(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, px(dc, 6, 4));
  },

  frame(dc, r0, f) {
    const g = dc.g;
    const r = snapRect(r0);
    for (let k = Math.min(f.stacked, 3); k > 0; k--) {
      const o = px(dc, 4) * k;
      raised(g, { x: r.x + o, y: r.y + o, w: r.w, h: r.h });
    }
    sunken(g, r, f.mode === 'none' ? FACE : HI);
    const head = { x: r.x + 2, y: r.y + 2, w: r.w - 4, h: Math.round(f.head.h) - 2 };
    const c1 = Math.round(head.w * 0.5);
    raised(g, { x: head.x, y: head.y, w: c1, h: head.h });
    raised(g, { x: head.x + c1, y: head.y, w: head.w - c1, h: head.h });
    const fs = px(dc, 11, 7);
    g.font = UI(fs);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillStyle = f.mode === 'none' ? SHADOW : DARK;
    g.fillText(fitText(g, f.title ? f.title.replace(/ \(.*\)$/, '').toLowerCase().replace(/^./, (c) => c.toUpperCase()) : 'Name', (s) => UI(s), fs, c1 - (f.head.x - r.x) - 8), f.head.x + 5, head.y + head.h / 2 + 0.5);
    const capW = f.cap ? drawCap(g, f.cap, head.x + head.w - 5, head.y + head.h / 2 + 0.5, capOpts(dc, DARK)) : 0;
    g.textAlign = 'left';
    g.fillStyle = f.mode === 'none' ? SHADOW : DARK;
    // the column's heading, where the capacity leaves room for it
    const vh = f.mode === 'returned' ? 'Last value' : 'Value';
    if (!capW || g.measureText(vh).width <= head.w - c1 - 14 - capW) g.fillText(fitText(g, vh, (s) => UI(s), fs, head.w - c1 - 8), head.x + c1 + 5, head.y + head.h / 2 + 0.5);

    for (const row of f.rows) {
      const rr = { x: r.x + 2, y: Math.round(row.rect.y), w: r.w - 4, h: Math.round(row.rect.h) };
      const sel = row.recent || row.flash > 0.5;
      if (sel) {
        g.fillStyle = NAVY;
        g.fillRect(rr.x, rr.y, rr.w, rr.h);
      } else if (row.flash > 0) {
        g.fillStyle = `rgba(0,0,128,${row.flash})`;
        g.fillRect(rr.x, rr.y, rr.w, rr.h);
      }
      // tiny icon: param = key, local = document
      const is = Math.max(4, rr.h * 0.42);
      const ix = rr.x + 4;
      const iy = rr.y + (rr.h - is) / 2;
      if (!row.depth) {
        g.fillStyle = row.param ? '#808000' : HI;
        g.fillRect(ix, iy, is, is);
        g.strokeStyle = sel ? HI : DARK;
        g.lineWidth = 1;
        g.strokeRect(ix + 0.5, iy + 0.5, is - 1, is - 1);
      }
      const textCol = f.mode === 'none' ? SHADOW : sel ? HI : f.mode === 'returned' ? SHADOW : DARK;
      g.fillStyle = textCol;
      g.font = UI(fs);
      g.fillText(fitText(g, row.name, (s) => UI(s), fs, c1 - is - 12), ix + is + 4, rr.y + rr.h / 2 + 0.5);
      if (row.tag) {
        drawTag(g, row.tag, rr.x + c1 + 3, rr.y + rr.h / 2, rr.w - c1 - 6, { font: (s) => UI(s), size: fs, col: row.kind === 'dangling' ? '#800000' : '#0000ff', fill: HI, h: rr.h - 3, radius: 0, left: true, look: TAG });
        continue;
      }
      if (!row.value) continue;
      let vx = rr.x + c1 + 3;
      let vw = rr.w - c1 - 6;
      if (row.past?.length) {
        // what it held before, dimmed, then the value: "? → 0 → 16"
        const pt = pastText(g, row.past, vw - g.measureText(fitText(g, row.value, (s) => UI(s), fs, vw)).width - 4);
        g.fillStyle = SHADOW;
        g.fillText(pt, vx, rr.y + rr.h / 2 + 0.5);
        const pw = g.measureText(pt).width;
        vx += pw;
        vw -= pw;
      }
      let col = textCol;
      if (!sel && f.mode === 'live') col = row.kind === 'ptr' ? '#0000ff' : row.kind === 'dangling' ? '#800000' : row.kind === 'undef' || row.kind === 'null' ? SHADOW : DARK;
      g.fillStyle = col;
      const t = fitText(g, row.value, (s) => UI(s), fs, vw);
      g.fillText(t, vx, rr.y + rr.h / 2 + 0.5);
      if (row.kind === 'ptr' || row.kind === 'dangling') {
        const tw = g.measureText(t).width;
        g.fillRect(vx, Math.round(rr.y + rr.h / 2 + fs * 0.5), tw, 1);
        if (row.kind === 'dangling') g.fillRect(vx, Math.round(rr.y + rr.h / 2), tw, 1);
      }
    }
  },

  chest(dc, r, c) {
    const g = dc.g;
    floppy(g, r, c.value, dc.z);
    if (c.flash > 0) {
      g.fillStyle = `rgba(255,255,0,${0.6 * c.flash})`;
      g.fillRect(r.x, r.y, r.w, r.h);
    }
    // desktop-icon label
    const fs = px(dc, 11, 7);
    g.font = UI(fs);
    const tw = g.measureText(c.name).width + 4;
    const lx = Math.round(r.x + r.w + px(dc, 4));
    const ly = Math.round(r.y + r.h / 2 - fs / 2 - 1);
    if (c.selected || c.recent) {
      g.fillStyle = NAVY;
      g.fillRect(lx, ly, tw, fs + 3);
      focusRect(g, { x: lx, y: ly, w: tw, h: fs + 3 }, '#ffff00');
    }
    g.fillStyle = HI;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillText(c.name, lx + 2, ly + 1);
    if (c.hovered && !c.selected) focusRect(g, { x: r.x - 2, y: r.y - 2, w: r.w + 4, h: r.h + 4 }, HI);
  },

  proc(dc, r0, p) {
    const g = dc.g;
    const r = snapRect(r0);
    raised(g, r);
    const tb = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: px(dc, 18, 9) };
    titleBar(dc, tb, 'MS-DOS Prompt', p.state === 'running', true);
    const body = { x: r.x + 4, y: tb.y + tb.h + 2, w: r.w - 8, h: r.h - tb.h - 9 };
    g.fillStyle = DARK;
    g.fillRect(body.x, body.y, body.w, body.h);
    const fs = px(dc, 11, 7);
    g.font = MONO(fs);
    g.fillStyle = FACE;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    const room = Math.max(3, (p.lines ?? 2) + 1);
    const more = hiddenLines(p.out, room);
    const lines = [`C:\\>${argLine(p.args)}`, ...(more ? [`... ${more} more line${more === 1 ? '' : 's'}`] : []), ...tailLines(p.out, more ? room - 1 : room)];
    if (p.state === 'done' && p.exit !== null) lines.push(`exit ${p.exit}`, 'C:\\>');
    if (p.state === 'crashed') lines.push('Abnormal program', 'termination');
    // stderr's text in red (it reaches the same screen, unbuffered)
    const runs = p.errSpans?.length ? tailRuns(p.out, p.errSpans, more ? room - 1 : room) : null;
    const head = 1 + (more ? 1 : 0);
    lines.forEach((l, i) => {
      if (runs && i >= head && i < head + runs.length) drawRuns(g, runs[i - head], body.x + 3, body.y + 3 + i * (fs + 2), body.w - 6, FACE, '#ff5555');
      else g.fillText(fitText(g, l, MONO, fs, body.w - 6), body.x + 3, body.y + 3 + i * (fs + 2));
    });
    const blink = Math.floor(dc.time * 2) % 2 === 0;
    if ((p.state === 'running' || p.state === 'idle' || p.state === 'done') && blink) {
      const ly = body.y + 3 + (lines.length - (p.state === 'done' ? 1 : 0)) * (fs + 2);
      const lx = p.state === 'done' ? body.x + 3 + g.measureText('C:\\>').width : body.x + 3;
      g.fillRect(lx, ly + fs - 2, fs * 0.6, 2);
    }
    if (p.selected) handles(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 }, px(dc, 6, 4));
    else if (p.hovered) focusRect(g, { x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6 });
  },

  plate(dc, x, y, text, kind, role) {
    const g = dc.g;
    const fs = px(dc, 11, 7);
    g.font = UI(fs, kind === 'ret');
    const h = fs + 6;
    // a belt's argument or return value: a tooltip cut to its role's shape
    const w = Math.round(g.measureText(text).width + 8 + (role ? h * 0.6 : 0));
    const bx = Math.round(x - w / 2);
    const by = Math.round(y - h / 2);
    if (role) {
      g.fillStyle = 'rgba(0,0,0,0.35)';
      platePath(g, Math.round(x) + 2, Math.round(y) + 2, w, h, role);
      g.fill();
      platePath(g, Math.round(x) + 0.5, Math.round(y) + 0.5, w, h, role);
      g.fillStyle = kind === 'void' ? FACE : '#ffffe1';
      g.fill();
      g.strokeStyle = DARK;
      g.lineWidth = 1;
      g.stroke();
    } else {
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(bx + 2, by + 2, w, h);
    g.fillStyle = kind === 'void' ? FACE : '#ffffe1';
    g.fillRect(bx, by, w, h);
    g.strokeStyle = DARK;
    g.lineWidth = 1;
    g.strokeRect(bx + 0.5, by + 0.5, w - 1, h - 1);
    }
    g.fillStyle = kind === 'ptr' ? '#0000ff' : kind === 'void' ? SHADOW : DARK;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, bx + w / 2, by + h / 2 + 0.5);
    if (kind === 'ptr') g.fillRect(bx + 4, by + h - 3, w - 8, 1);
  },

  wire(dc, pts, complete) {
    const g = dc.g;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    strokeLine(g, pts, Math.max(3, 4 * dc.z), DARK);
    strokeLine(g, pts, Math.max(1.5, 2 * dc.z), '#ffff00');
    if (!complete) return;
    const [x, y] = pts[pts.length - 1];
    const [px0, py0] = pts[pts.length - 2];
    const l = Math.hypot(x - px0, y - py0) || 1;
    const s = Math.max(6, 9 * dc.z);
    arrowHead(g, x, y, (x - px0) / l, (y - py0) / l, s + 2, DARK);
    arrowHead(g, x - ((x - px0) / l) * 1.5, y - ((y - py0) / l) * 1.5, (x - px0) / l, (y - py0) / l, s - 1, '#ffff00');
  },

  dangling(dc, [x, y]) {
    const g = dc.g;
    const L = 22 * dc.z;
    strokeLine(g, [[x, y], [x + L, y + L * 0.4]], Math.max(1.5, 2 * dc.z), '#ff0000', [3, 3]);
    g.fillStyle = '#ff0000';
    g.font = UI(px(dc, 12, 8), true);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText('×', x + L + 2, y + L * 0.4);
  },

  pulse(dc, x, y) {
    const g = dc.g;
    const s = px(dc, 9, 5);
    g.fillStyle = '#ffff00';
    g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
    g.strokeStyle = DARK;
    g.strokeRect(Math.round(x - s / 2) + 0.5, Math.round(y - s / 2) + 0.5, s - 1, s - 1);
  },

  ghost(dc, r0, label) {
    const g = dc.g;
    const r = snapRect(r0);
    focusRect(g, r, HI);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(r.x, r.y, r.w, r.h);
    g.font = UI(px(dc, 11, 7));
    g.fillStyle = HI;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(fitText(g, label, (s) => UI(s), px(dc, 11, 7), r.w - 10), r.x + r.w / 2, r.y + r.h / 2);
  },

  beltHandle(dc, [x, y]) {
    const g = dc.g;
    const s = px(dc, 8, 6);
    g.fillStyle = HI;
    g.fillRect(Math.round(x - s / 2) - 1, Math.round(y - s / 2) - 1, s + 2, s + 2);
    g.fillStyle = NAVY;
    g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  },

  icon(g, kind: IconKind, s) {
    const u = s / 24;
    switch (kind) {
      case 'node':
        g.fillStyle = FACE; g.fillRect(2 * u, 3 * u, 20 * u, 17 * u);
        bevel(g, { x: 2 * u, y: 3 * u, w: 20 * u, h: 17 * u }, HI, DARK);
        g.fillStyle = NAVY; g.fillRect(3 * u, 4 * u, 18 * u, 4 * u);
        g.fillStyle = NAVY; g.fillRect(5 * u, 13 * u, 9 * u, 3 * u);
        return;
      case 'belt':
        g.strokeStyle = HI; g.lineWidth = 2 * u;
        g.beginPath(); g.moveTo(3 * u, 12 * u); g.lineTo(17 * u, 12 * u); g.stroke();
        arrowHead(g, 21 * u, 12 * u, 1, 0, 6 * u, DARK);
        return;
      case 'frame':
        g.fillStyle = HI; g.fillRect(3 * u, 4 * u, 18 * u, 16 * u);
        bevel(g, { x: 3 * u, y: 4 * u, w: 18 * u, h: 16 * u }, SHADOW, HI);
        g.fillStyle = FACE; g.fillRect(4 * u, 5 * u, 16 * u, 3 * u);
        g.fillStyle = NAVY; g.fillRect(4 * u, 12 * u, 16 * u, 3 * u);
        return;
      case 'wire':
        g.strokeStyle = DARK; g.lineWidth = 4 * u;
        g.beginPath(); g.moveTo(3 * u, 7 * u); g.bezierCurveTo(8 * u, 22 * u, 16 * u, 22 * u, 20 * u, 8 * u); g.stroke();
        g.strokeStyle = '#ffff00'; g.lineWidth = 2 * u; g.stroke();
        return;
      case 'chest':
        floppy(g, { x: 4 * u, y: 3 * u, w: 16 * u, h: 18 * u }, '', 0.5);
        return;
      default:
        genericIcon(g, kind, s, DARK, FACE);
    }
  },
};

// the IN dock, printf's buffer and stdin as its own list views, the option
// button their light; the heap's cards and the types as raised dialogs
Object.assign(classic, panelParts(classic, LAMP, {
  state: (st, stale) => (stale ? SHADOW : st === 'running' ? NAVY : st === 'waiting' ? '#808000' : st === 'error' ? '#b00000' : SHADOW),
  accent: () => NAVY,
  line: () => DARK,
  ports: (dc, r, ins) => {
    const pw = px(dc, 4, 2);
    for (const y of ins) raised(dc.g, { x: r.x - pw, y: Math.round(y - px(dc, 5, 2)), w: pw, h: px(dc, 10, 4) });
  },
}));
const dialog = (inset: boolean) => (dc: Dc, r: Rect, o: { edge: string | null }) => {
  const R = snapRect(r);
  raised(dc.g, R);
  if (inset) sunken(dc.g, { x: R.x + 3, y: R.y + 3, w: R.w - 6, h: R.h - 6 }, HI);
  if (o.edge) focusRect(dc.g, { x: R.x + 2, y: R.y + 2, w: R.w - 4, h: R.h - 4 }, o.edge);
};
classic.heapBar = (dc, r, b) => drawHeapBar(dc, r, b, { ...heapPalette, body: dialog(false) });
classic.heapCard = (dc, r, c) => drawHeapCard(dc, r, c, { ...heapPalette, body: dialog(true) });
classic.typeCard = (dc, r, t) => drawTypeCard(dc, r, t, { card: FACE, head: '#c8d8fc', edge: DARK, text: DARK, muted: SHADOW, faint: SHADOW, name: '#000080', accent: NAVY, ui: (s, w = 400) => UI(s, w >= 600), mono: (s) => MONO(s), radius: 0, body: dialog(false) });
