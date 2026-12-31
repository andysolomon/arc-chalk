import type { ReactNode } from "react";

/**
 * The tool row's glyphs, drawn as one family: a 24-unit grid, a 2-unit
 * stroke, round ends and round joins, sized by CSS. The button owns the
 * label.
 *
 * Select, Hand, Text, the bin and the tick are Lucide's `mouse-pointer-2`,
 * `hand`, `type`, `trash-2` and `check` (lucide-static 1.95.0). The football
 * glyphs are drawn for Chalk on Lucide's rules, from three parts a Coach
 * reads on the field: the man, the route and the take-off mark.
 *
 * Lucide's notice, kept with the paths it covers:
 *
 * ISC License
 *
 * Copyright (c) 2026 Lucide Icons and Contributors
 *
 * Permission to use, copy, modify, and/or distribute this software for any
 * purpose with or without fee is hereby granted, provided that the above
 * copyright notice and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
 * WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
 * MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
 * ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
 * WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
 * ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
 * OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 *
 * `type`, `trash-2` and `check` are derived from Feather:
 *
 * The MIT License (MIT)
 *
 * Copyright (c) 2013-present Cole Bemis
 *
 * Permission is hereby granted, free of charge, to any person obtaining a
 * copy of this software and associated documentation files (the
 * "Software"), to deal in the Software without restriction, including
 * without limitation the rights to use, copy, modify, merge, publish,
 * distribute, sublicense, and/or sell copies of the Software, and to permit
 * persons to whom the Software is furnished to do so, subject to the
 * following conditions:
 *
 * The above copyright notice and this permission notice shall be included
 * in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
 * OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
 * MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN
 * NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
 * OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
 * USE OR OTHER DEALINGS IN THE SOFTWARE.
 */
export type ChalkToolbarGlyph =
  | "select"
  | "hand"
  | "concept"
  | "add-text"
  | "clear-lines"
  | "clear-players"
  | "delete-selection"
  | "finish-route";

/** What every glyph in the family is drawn with. */
const family = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  viewBox: "0 0 24 24",
} as const;

/**
 * The take-off mark (ADR 0077): an × in the glyph's lower right, the same
 * size and place on both clears, so the pair reads as what goes and that it
 * goes. It sits where Lucide puts the × on `user-round-x`.
 */
const off = (
  <>
    <path d="m16.5 16.5 5 5" />
    <path d="m21.5 16.5-5 5" />
  </>
);

const shapes: Record<ChalkToolbarGlyph, ReactNode> = {
  select: (
    <path d="M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z" />
  ),
  hand: (
    <>
      <path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2" />
      <path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2" />
      <path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8" />
      <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </>
  ),
  concept: (
    // A man and the route he is given: off the line, then the break.
    <>
      <circle cx="7" cy="18" r="3" />
      <path d="M7 15V8h13" />
      <path d="m16 4 4 4-4 4" />
    </>
  ),
  "add-text": (
    <>
      <path d="M12 4v16" />
      <path d="M4 7V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v2" />
      <path d="M9 20h6" />
    </>
  ),
  "clear-lines": (
    // The route alone, with no man under it, and the ×: the lines go and
    // the men stay.
    <>
      <path d="M4 20V8h12" />
      <path d="m12 4 4 4-4 4" />
      {off}
    </>
  ),
  "clear-players": (
    // The man, and the ×.
    <>
      <circle cx="9" cy="9" r="6" />
      {off}
    </>
  ),
  "delete-selection": (
    <>
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </>
  ),
  "finish-route": <path d="M20 6 9 17l-5-5" />,
};

export function ChalkToolbarIcon({ glyph }: { glyph: ChalkToolbarGlyph }) {
  return (
    <svg
      aria-hidden="true"
      className="chalk-toolbar-icon"
      focusable="false"
      width="20"
      height="20"
      {...family}
    >
      {shapes[glyph]}
    </svg>
  );
}

/**
 * The two sides of the ball as their letters: O and D, in the family's own
 * line. Each is in its unit's colour (ADR 0051), and the other side's letter
 * goes grey while its men are off the field. The rail's two buttons and the
 * sidebar's rows draw the same two letters, so one mark means one side
 * wherever it stands.
 */
export function UnitLetter({
  off: offField = false,
  shadow = false,
  size = 20,
  unit,
}: {
  /** A shadow that is hidden, or not in the play yet. */
  off?: boolean;
  /** The other side's letter: the side the play is drawn against. */
  shadow?: boolean;
  size?: number;
  unit: "offense" | "defense";
}) {
  return (
    <svg
      aria-hidden="true"
      className="unit-letter"
      data-off={offField ? "true" : undefined}
      data-shadow={shadow ? "true" : undefined}
      data-unit={unit}
      focusable="false"
      height={size}
      width={size}
      {...family}
    >
      {unit === "offense" ? (
        <ellipse cx="12" cy="12" rx="7.5" ry="9" />
      ) : (
        <path d="M5.5 3h4a9 9 0 0 1 0 18h-4z" />
      )}
    </svg>
  );
}
