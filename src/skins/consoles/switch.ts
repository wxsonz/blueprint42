import { chevron, ride, smooth } from '../belts';
import { backdrop, countBadge, makeSkin, softShadow, type Palette, type Theme } from '../kit';
import type { Dc } from '../types';
import { rrect, strokeLine, Walk } from '../util';
import { bar, MONO, NUNITO, text } from './common';
import { fieldTag, lightLamp } from '../looks';

// The Switch HOME Menu: Basic White (#ebebeb) or Basic Black (#2d2d2d),
// plain square-ish tiles, and the selection: an outline 5px thick, 5px out
// from the tile, pulsing between hsl(200 100% 50%) and hsl(200 100% 80%)
// (from Adam Argyle's measured recreation); the selected title in cyan.
function switchOf(dark: boolean): Theme {
  const p: Palette = dark ? {
    bg: '#2d2d2d', card: '#3a3a3a', panel: '#333333', line: '#4f4f4f',
    fg: '#ffffff', dim: '#b4b4b4', faint: '#7a7a7a', accent: '#00c3e3', ptr: '#ff3c28', ret: '#4cd964', wait: '#ffcc00', err: '#ff3c28',
    param: '#7fe3f3', cell: '#1f4a54', track: '#262626',
  } : {
    bg: '#ebebeb', card: '#ffffff', panel: '#f6f6f6', line: '#d6d6d6',
    fg: '#2d2d2d', dim: '#6b6b6b', faint: '#a0a0a0', accent: '#0ab0cf', ptr: '#e6321f', ret: '#1e9e45', wait: '#c98f00', err: '#e6321f',
    param: '#0a93ae', cell: '#d4f3f9', track: '#ffffff',
  };
  const pulse = (dc: Dc) => `hsl(200 100% ${65 + 15 * Math.sin(dc.time * 3.2)}%)`;
  return {
    id: dark ? 'switch-dark' : 'switch', name: 'Switch', blurb: dark ? 'Basic Black: plain tiles, the pulsing blue outline' : 'Basic White: plain tiles, the pulsing blue outline',
    p, ui: NUNITO, mono: MONO('"JetBrains Mono"'), radius: 4, spotlight: dark ? 'rgba(0,0,0,0.55)' : 'rgba(200,200,200,0.6)',
    pulseColor: 'rgba(0,160,255,0.9)',
    // A hollow channel, drawn like the HOME Menu's selection outline: a flat
    // 2px-outlined strip with square ends. Idle it is grey; live the outline
    // pulses through the blue of the selection and small cyan blocks slide
    // through it the data's way.
    belt(dc, pts, o, t) { pts = smooth(dc, pts);
      const g = dc.g;
      const z = dc.z;
      const w = Math.max(6, 9 * z);
      const edge = Math.max(1.5, 2 * z);
      g.lineCap = 'butt';
      g.lineJoin = 'miter';
      const outline = o.live ? pulse(dc) : o.hovered || o.selected ? p.dim : p.faint;
      if (o.selected) strokeLine(g, pts, w + edge * 2 + 8 * z, dark ? 'rgba(0,195,227,0.25)' : 'rgba(10,176,207,0.22)');
      strokeLine(g, pts, w + edge * 2, outline);
      strokeLine(g, pts, w, p.card);
      const walk = new Walk(pts);
      if (o.live) {
        const s = w * 0.6;
        g.fillStyle = p.accent;
        ride(dc, walk, o, 70 * z, Math.max(22, 34 * z), (x, y) => g.fillRect(x - s / 2, y - s / 2, s, s), 0, s);
      }
      const e = walk.at(walk.length);
      g.lineCap = 'square';
      g.lineWidth = Math.max(2, 3 * z);
      g.strokeStyle = outline;
      chevron(g, e.x + e.dx * w * 0.9, e.y + e.dy * w * 0.9, e.dx, e.dy, Math.max(5, 8 * z));
      countBadge(dc, pts, o, t);
    },
    card(dc, r, o) {
      const g = dc.g;
      rrect(g, r.x, r.y, r.w, r.h, Math.max(1, 4 * dc.z));
      if (o.fill !== 'transparent') {
        g.fillStyle = o.kind === 'wall' ? (dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)') : p.card;
        g.fill();
      }
      g.strokeStyle = o.glow ? pulse(dc) : p.line;
      g.lineWidth = o.glow ? Math.max(2, 3 * dc.z) : 1;
      g.stroke();
    },
    background(dc) {
      backdrop(dc, dark ? 'switch-dark' : 'switch', (g, W, H) => {
        g.fillStyle = p.bg;
        g.fillRect(0, 0, W, H);
      });
    },
    window: {
      border: 0, corner: 4, titleH: 30, face: p.card, workspace: dark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.025)',
      frame(dc, r, active, face) {
        const g = dc.g;
        const rad = Math.max(1, 4 * dc.z);
        softShadow(dc, r, 4, 6, dark ? 'rgba(0,0,0,0.5)' : 'rgba(0,0,0,0.16)', 1.5 * dc.z);
        rrect(g, r.x, r.y, r.w, r.h, rad);
        g.fillStyle = face;
        g.fill();
        g.fillStyle = dark ? '#414141' : '#f4f4f4';
        g.fillRect(r.x, r.y + 30 * dc.z - 1, r.w, 1);
        if (active) {
          // 5px out, 5px thick, breathing between two blues
          const k = 5 * dc.z;
          rrect(g, r.x - k - k / 2, r.y - k - k / 2, r.w + 3 * k, r.h + 3 * k, rad + k * 1.5);
          g.strokeStyle = pulse(dc);
          g.lineWidth = Math.max(2, k);
          g.stroke();
        }
      },
      titleBar(dc, r, title, active) {
        // the selected title reads in the Switch's cyan-blue
        text(dc, r, title, NUNITO, 13.5, active ? (dark ? '#00c3e3' : '#0a9fcf') : p.dim, { w: 700, x: r.x + 12 * dc.z });
      },
      progress(dc, r, fill, anim) {
        bar(dc, r, fill, anim, dark ? '#262626' : '#e2e2e2', dark ? '#00c3e3' : '#0ab0cf');
      },
    },
  };
}
// The newer pictures from the HOME Menu's own parts: capacity is its slim
// bar (the theme's cyan; amber at the limit, red past it), a pointer's
// address a plain rounded tile, the IN dock's state a dot inside the
// selection outline, pulsing between its two cyans while it serves a call.
function withSwitchLook(t: Theme, dark: boolean): Theme {
  // storage as a System Settings list: a plain tile, the heading in bold
  // over a hairline, in the selected title's cyan while live
  t.panel = (dc, r, head, title, live) => {
    const g = dc.g;
    const rad = Math.max(1, 4 * dc.z);
    rrect(g, r.x, r.y, r.w, r.h, rad);
    // a shade off the window's face, as Settings sets its groups on the page
    g.fillStyle = dark ? '#2d2d2d' : '#f0f0f0';
    g.fill();
    g.fillStyle = dark ? '#4f4f4f' : '#d6d6d6';
    g.fillRect(r.x + 8 * dc.z, head.y + head.h - 1, r.w - 16 * dc.z, 1);
    text(dc, head, title.toLowerCase().replace(/^./, (c) => c.toUpperCase()), NUNITO, 11, live ? (dark ? '#00c3e3' : '#0ab9e6') : dark ? '#ffffff' : '#2d2d2d', { w: 700, x: head.x + 9 * dc.z });
  };
  return Object.assign(t, { ptrTags: true, plateShapes: true, capacity: true, normMarks: true, stderr: true, shelves: true }, {
    look: {
      cap: {
        w: (s: number) => s * 4.6,
        h: (s: number) => Math.max(3, s * 0.42),
        draw(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: { used: number; max: number }, col: string) {
          bar({ g, z: 1, cs: 40, time: 0, vw: 0, vh: 0 }, { x, y: y - h / 2, w, h }, Math.min(1, c.used / c.max), false, dark ? '#4f4f4f' : '#d6d6d6', c.used >= c.max ? col : '#00c3e3');
        },
      },
      tag: fieldTag((g, x, top, w, h, col) => {
        rrect(g, x + 0.5, top + 0.5, w - 1, h - 1, Math.min(4, h / 3));
        g.fillStyle = dark ? '#2d2d2d' : '#ebebeb'; g.fill();
        g.strokeStyle = col; g.lineWidth = 1; g.stroke();
      }),
      dock: lightLamp((dc: Dc, x: number, y: number, r: number, col: string | null, state) => {
        const g = dc.g;
        g.beginPath(); g.arc(x, y, r * 0.9, 0, Math.PI * 2);
        g.fillStyle = col ?? (dark ? '#4f4f4f' : '#d6d6d6'); g.fill();
        if (col) {
          const k = state === 'running' ? 0.5 + 0.5 * Math.sin(dc.time * 4) : 0;
          g.strokeStyle = `hsl(200 100% ${50 + 30 * k}%)`;
          g.lineWidth = Math.max(1.2, 1.6 * dc.z);
          g.beginPath(); g.arc(x, y, r * 1.8, 0, Math.PI * 2); g.stroke();
        }
      }, { size: 3 }),
    },
  });
}

export const switchTheme = withSwitchLook(switchOf(false), false);

export const nswitch = { ...makeSkin(switchTheme), mode: 'light' as const };
export const nswitchDark = { ...makeSkin(withSwitchLook(switchOf(true), true)), variantOf: 'switch', mode: 'dark' as const };
