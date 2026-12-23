---
status: accepted
---

# The field goes dark with the shell

ADR 0061 gave the shell a dark theme but kept the field, its minimap and the print
sheet on white paper, and left a dark field on screen undecided. A Coach working at
night in dark mode still looked at a bright white field in the middle of a dark
screen.

## Decision

**Under a dark shell, the field on screen goes dark by default.** That covers the
editor's field and minimap, the Preview a Play's card opens on the Playbooks page, and
the two copies the Conflict Inbox compares (`.field-wrap`).
The print preview (`.print-sheet`), exports, the share page and Present are
unchanged: what prints stays on paper. Under a light shell the field is paper, as before.

**Settings → Appearance gains a Field choice: Match theme or Paper.** Match theme is
the default. Paper keeps the field white under a dark shell, the way it was under
ADR 0061. Like the theme, the choice belongs to the device: `localStorage` key
`chalk.field` (only `"paper"` is stored). `apps/web/src/app/theme.ts` sets
`<html data-field="paper">` and keeps it in step across tabs, and the inline script
in `apps/web/index.html` sets it before the first paint.

**It is only CSS, so exports cannot pick it up.** The scene builder in
`@chalk/render` writes colours into SVG presentation attributes, and exports render
the same React markup to a string. On screen, a CSS property outranks a
presentation attribute, so `app.css` does two things:

- The field and minimap take the dark token ramp, through the same rule as
  `:root[data-theme="dark"]`. Seasonal tints do not reach the field.
- Each colour the builder writes is swapped for a dark-ground partner by attribute
  selector (`[fill="#171717" i]` and so on). Paper and ink trade places, so a solid
  man keeps legible text, and the palette and coverage colours brighten just enough
  to hold against the dark. The swaps sit under `:where(...)`, so the selection
  rules still win. A yellow sticky stays yellow, so ink words on it stay ink.

A blanket `filter: invert()` was rejected. It turns yellow dark and shifts every hue,
so a yellow route would disappear on the dark ground.

**A Play's card repeats the dark field's colours.** A card's picture is an SVG in an
`<img>`, which cannot read the page's stylesheet. `apps/web/src/library/play-thumbnail.ts`
writes the same dark partners into the picture, so a card and its Preview match under a
dark shell. The cards keep that dark ground under a light shell too (ADR 0061).

**A card draws men at the field's own scale.** The card uses the editor's proportions, and
a man's symbol shrinks with the crop. Linemen stand 36 field pixels apart and a man is 26
across, so men who stand clear of each other on the field stand clear on the card. The
Formations and Defenses pictures follow the same rule.

## Consequences

- A colour added to `@chalk/render`, `field-diagram.tsx` or `field-minimap.tsx`
  needs a partner in the dark-field block in `app.css`. Without one it shows as its
  print colour on the dark ground. A palette or coverage colour also needs its partner in
  `play-thumbnail.ts`.
- A change to the card art bumps `PLAY_THUMBNAIL_RENDERER_VERSION`, so each device draws
  its saved pictures again.
- `tests/e2e/card-art.spec.ts` and `phone-card-art.spec.ts` check that no two men touch on
  a card and that the Preview follows the theme and the Field choice.
- `tests/e2e/appearance.spec.ts` checks the dark field, Paper, the choice reaching
  another tab, the boot attribute, and the words on a yellow sticky. It saves
  `editor-dark.png`, `editor-dark-field.png` and `sticky-dark.png`.
  `shell-conflicts.spec.ts` and `phone-shell-conflicts.spec.ts` check the Conflict
  Inbox's two copies. `phone-appearance.spec.ts` and `thanksgiving.spec.ts`
  now expect the dark field under a dark shell.
- The parity goldens still run in light, so they are unchanged.
