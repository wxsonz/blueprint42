# The WIP skins catch up: every newer picture, from each skin's own parts

*2026-10-03* · **Status:** Accepted

The author asked for the WIP skins (every skin but PS1–PS4, Minimal and
Barebone) to have every feature Minimal and Barebone have, each drawn so it
looks like it came from the thing the skin is after. Until now they had none
of them: no Norm capacity, no Norm marks, pointers as plain values, plates
without roles, stderr in the output colour, no IN dock, no printf buffer, no
stdin, the old heap shelf instead of the heap bar, no types shelf.

- **Built from the skin's parts, as `docs/SKINS.md` asks.** Capacity is the
  era's own progress bar (Windows and Mac skins pass `WindowStyle.progress`
  to `looks.ts` `progressCap`) or an equivalent part of the thing (a Game
  Boy HP bar, Memory Card blocks, a drawing's scale bar, a factory panel
  meter, an equaliser, the PS5's download capsule, a volume bar). A
  pointer's address is the era's text field, or from Leopard on, the token
  Mail draws for a recipient (NSTokenField's blue lozenge: a short label that
  stands for an address). The IN dock's light is a radio button (Windows 3.1
  to 7, System 7, OS 9), one traffic light (Aqua on), a live tile (Metro),
  or the thing's own lamp (a warning lamp, the disc slot's glow, the violet
  cube, a play-state glyph). Each skin's entry in `docs/SKINS.md` says which.
- **The IN dock, printf's buffer and stdin are the skin's storage panel**
  (`skins/storage.ts` `panelParts`, moved out of `kit.ts` so hand-written
  skins use it too): rows and a lamp, as PS1–PS4's dock already was. stdin
  joins the panel: what a read took (or what's left, or that a read now
  returns 0) and how much is taken.
- **The heap bar, its cards and the types shelf keep the shared drawings**
  (`heapbar.ts`, `typeshelf.ts`) with a new `body` hook: the skin's own card
  under the same text. Kit themes opt in with `Theme.shelves`.
- **PS1–PS4 are untouched.** They're reviewed; stdin from the panel is given
  only to themes with `shelves`, so their pictures are the same
  (`tools/pixcmp`: the reviewed skins differ from HEAD only on the grid
  pane's corners, decision 051's change). Giving them the rest is one flag
  each, the author's call.
- **Amp's process box hid the output**: its LCD showed only a big RUN or
  EXIT readout. It now scrolls what the program printed (stderr in red)
  above a smaller readout (decision 046: nothing hidden).
- **Skin contract:** printf's buffer and stdin may reach as far past their
  rect as a frame does (they are a storage panel: Aqua's drop shadow); the
  new heap and type cards stay in their boxes (a kit card is inset 2 px for
  them: Blueprint's drafted corners overshoot).
- **Storage panels in each skin's look** (2026-10-04, the author: "close to
  their original design"). An audit of every WIP skin found one thing off
  in almost all of them: the machine's storage panels were the kit's plain
  card with a caption, the same in XP as in Factory. Each kit skin now
  draws its own (`Theme.panel`): the desktop eras as their list view
  (`looks.ts` `listPanel`: body, header band, column divider, stripes where
  the era had them), the others as their own box (a Game Boy text box, a
  drawing's title block, a control cabinet, a neon sign, the PS5's glass
  cards, GameCube's violet panels, Wii bezels, Switch settings groups).
  Classic, Aqua and Amp already drew theirs. A selection ring (PS5,
  Switch) stays on the one thing selected: on a running machine's every
  panel it was noise, so live there is the heading's colour.
