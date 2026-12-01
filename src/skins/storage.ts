// The engine's newer pictures built from a skin's own storage panel
// (docs/SKINS.md, "Prototyping new pictures"): the IN dock, printf's buffer
// and stdin are each that panel (`skin.frame`: its head, rows, tags and
// capacity), titled and filled with rows, and the skin's own light (`lamp`)
// shows their state. The types shelf and the heap bar keep the shared
// drawings (`typeshelf.ts`, `heapbar.ts`) on the skin's own card. Kit skins
// get these through `Theme.look`; hand-written skins call them directly.
import type { Dc, DockInfo, Rect, RowInfo, Skin } from './types';
import { INV_HEAD_PX, SLOT_PX } from '../machine';
import { cLiteral } from './stdbuf';

export interface PanelLamp {
  lamp(dc: Dc, r: Rect, head: Rect, s: { col: string; state: DockInfo['state']; stale: boolean }): void;
  inset?: number; // room at the head's left for the lamp, px at zoom 1
  run?: string; // the running colour, when it isn't the accent
}

export interface PanelColours {
  // read each time: a skin may change its colours (PS3's tints)
  state(s: DockInfo['state'], stale?: boolean): string;
  accent(): string;
  line(): string;
  upper?: boolean;
  // the skin's ports, one per incoming call, on the panel's left edge
  ports(dc: Dc, r: Rect, ins: number[], col: string): void;
}

const px = (dc: Dc, v: number, min = 1) => Math.max(min, v * dc.z);

// rows down a panel, as many as fit (a row that fills the panel exactly
// fits: without the tolerance, float rounding of the panel's screen position
// made it come and go as the camera moved)
function rowsIn(dc: Dc, r: Rect) {
  const rowH = SLOT_PX * dc.z;
  const top = r.y + INV_HEAD_PX * dc.z;
  const rows: RowInfo[] = [];
  const row = (name: string, value: string, kind: RowInfo['kind'], o: Partial<RowInfo> = {}) => {
    const y = top + rows.length * rowH;
    if (y + rowH <= r.y + r.h + rowH * 1e-6) rows.push({ name, value, kind, param: false, recent: false, flash: 0, rect: { x: r.x, y, w: r.w, h: rowH }, depth: 0, fold: null, ...o });
  };
  const room = () => Math.floor((r.y + r.h - top) / rowH + 1e-6) - rows.length;
  return { rows, row, room };
}

export function panelParts(skin: Skin, L: PanelLamp, c: PanelColours): Pick<Skin, 'dock' | 'stdbuf' | 'stdin'> {
  const cap = (s: string) => (c.upper ? s.toUpperCase() : s);
  const head = (dc: Dc, r: Rect, inset = 0): Rect => ({ x: r.x + inset, y: r.y, w: r.w - inset, h: INV_HEAD_PX * dc.z });
  return {
    dock(dc, r, d) {
      const g = dc.g;
      const col = d.state === 'running' && !d.stale && L.run ? L.run : c.state(d.state, d.stale);
      const live = d.state !== 'idle';
      const word = d.state === 'running' ? 'running' : d.state === 'waiting' ? `waiting on ${d.waitingOn ?? '…'}` : d.state === 'error' ? 'crashed' : '';
      const { rows, row, room } = rowsIn(dc, r);
      if (word) row('state', word, d.state === 'error' ? 'dangling' : 'int');
      if (d.state === 'error' && d.crash) row(`died at line ${d.crash.line}`, d.crash.msg || ' ', 'dangling');
      if (d.before !== null) row(`called before step ${d.before.toLocaleString('en-US')}`, 'not traced', 'none');
      else if (!d.args) row('not called', ' ', 'none');
      else if (!d.args.length) row('no arguments', ' ', 'none');
      else {
        // no room for the rest: say how many, never drop them silently
        const n = room();
        const fit = d.args.length > n ? Math.max(0, n - 1) : d.args.length;
        for (const a of d.args.slice(0, fit)) row(a.name, a.text, a.tag ? 'ptr' : 'int', { param: true, tag: a.tag });
        if (fit < d.args.length) row(`+${d.args.length - fit} more`, 'arguments', 'none');
      }
      // where the call came from, and which call it is, where there's room
      if (d.from) row('from', `${d.from.fn}${d.from.line !== null ? `:${d.from.line}` : ''}${d.from.nth[1] > 1 ? ` · ${d.from.nth[0]} of ${d.from.nth[1]}` : ''}`, 'none');
      if (d.stale) g.globalAlpha *= 0.5;
      skin.frame(dc, r, { title: cap(`IN${d.frames > 1 ? ` ×${d.frames}` : ''}`), mode: d.stale ? 'none' : live ? 'live' : d.last ? 'returned' : 'none', stacked: 0, rows, head: head(dc, r, px(dc, L.inset ?? 0, 0)), cap: d.cap });
      L.lamp(dc, r, head(dc, r), { col, state: d.state, stale: d.stale });
      g.globalAlpha = 1;
      if (d.editing) {
        g.fillStyle = c.accent();
        g.globalAlpha = 0.7;
        g.fillRect(r.x + r.w - px(dc, 3, 2), r.y, px(dc, 2, 1.5), r.h);
        g.globalAlpha = 1;
      }
      c.ports(dc, r, d.inPorts, live ? col : c.line());
    },
    // printf's buffer: the head's capacity is how full the buffer is, the
    // flush rule and what it holds as rows, the lamp lit while bytes wait
    stdbuf(dc, r, b) {
      const { rows, row } = rowsIn(dc, r);
      row(b.mode === 'terminal' ? 'to a terminal' : 'to a pipe', b.mode === 'terminal' ? 'flushed at \\n' : 'flushed when full', 'none');
      if (b.n) row('waiting', cLiteral(b.text), 'int');
      else if (b.flushed) row('→ terminal', cLiteral(b.flushed), 'int', { recent: true, flash: 1 });
      else row('holds', 'nothing', 'none');
      skin.frame(dc, r, { title: cap('printf'), mode: b.n ? 'live' : 'none', stacked: 0, rows, head: head(dc, r, px(dc, L.inset ?? 0, 0)), cap: b.cap > 0 ? { used: b.n, max: b.cap } : undefined });
      L.lamp(dc, r, head(dc, r), { col: b.n ? c.state('waiting') : c.state('idle'), state: b.n ? 'waiting' : 'idle', stale: false });
    },
    // stdin: what the run was given; a read takes from the front. The head
    // counts what's taken; the lamp is lit while a read takes some
    stdin(dc, r, b) {
      const total = b.text.length;
      const { rows, row } = rowsIn(dc, r);
      if (b.taken) row('→ program', cLiteral(b.taken), 'int', { recent: true, flash: 1 });
      else if (b.pos < total) row('left', cLiteral(b.text.slice(b.pos)), 'int');
      else row('all taken', 'a read returns 0', 'none');
      row('taken', `${b.pos}/${total} bytes`, 'none');
      skin.frame(dc, r, { title: cap('stdin'), mode: b.pos < total || b.taken ? 'live' : 'none', stacked: 0, rows, head: head(dc, r, px(dc, L.inset ?? 0, 0)) });
      L.lamp(dc, r, head(dc, r), { col: b.taken ? (L.run ?? c.state('running')) : c.state('idle'), state: b.taken ? 'running' : 'idle', stale: false });
    },
  };
}
