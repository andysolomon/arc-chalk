/**
 * The icons the controls draw, copied from `primitives.ts` in the Paper kit.
 * The line ends are drawn the way the field draws them.
 */
const PATHS = {
  endArrow: <path d="M2 8h11M9.2 4.2L13 8l-3.8 3.8" />,
  endDot: (
    <>
      <path d="M2 8h7" />
      <circle cx="11.4" cy="8" fill="currentColor" r="2.4" stroke="none" />
    </>
  ),
  endStop: <path d="M2 8h10.6M12.6 3.8v8.4" />,
  endZone: (
    <>
      <path d="M1.5 8h5.3" />
      <circle cx="10.6" cy="8" r="3.8" />
    </>
  ),
  endCurl: (
    <>
      <path d="M1.5 8h7.3" />
      <circle cx="11.2" cy="8" r="2.4" />
    </>
  ),
  endRead: (
    <>
      <path d="M1.5 8h5" />
      <path d="M10.5 4l4 4-4 4-4-4z" />
    </>
  ),
  endLand: (
    <>
      <path d="M2 8h7" />
      <path d="M8.8 5.4H14v5.2H8.8z" fill="currentColor" stroke="none" />
    </>
  ),
  endContinue: (
    <path d="M2 8h11.5M6.2 4.6L9.6 8l-3.4 3.4M10.1 4.6L13.5 8l-3.4 3.4" />
  ),
  endNone: <path d="M2 8h12" />,
  menu: <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />,
  more: <path d="M3.5 8h.01M8 8h.01M12.5 8h.01" strokeWidth={2.6} />,
  undo: (
    <>
      <path d="M4 6.5h5.5a3 3 0 0 1 0 6H6" />
      <path d="M6.5 4L4 6.5 6.5 9" />
    </>
  ),
  redo: (
    <>
      <path d="M12 6.5H6.5a3 3 0 0 0 0 6H10" />
      <path d="M9.5 4L12 6.5 9.5 9" />
    </>
  ),
  pointer: <path d="M3.5 2.5l9 5.2-4.2 1.1-1.9 4.2-2.9-10.5z" />,
  hand: (
    <path d="M5.5 8.5V4.2a.9.9 0 0 1 1.8 0V7m0-3.5a.9.9 0 0 1 1.8 0V7m0-2.6a.9.9 0 0 1 1.8 0V7.5m0-1.6a.9.9 0 0 1 1.8 0v3.3c0 2.5-1.7 4.3-4.2 4.3h-.7c-1.8 0-3.1-1-3.8-2.6l-1.3-2.6a.9.9 0 0 1 1.6-.8l1.2 1.5" />
  ),
  formation: (
    <>
      <circle cx="4" cy="6.8" r="1.6" />
      <circle cx="8" cy="6.8" r="1.6" />
      <circle cx="12" cy="6.8" r="1.6" />
      <circle cx="8" cy="11.4" r="1.6" />
    </>
  ),
  concept: (
    <>
      <path d="M4 13V5l3-2.5M12 13V8L9 6" />
      <path d="M5.2 2.5H7v1.8" />
    </>
  ),
  text: <path d="M3.5 4h9M8 4v9" />,
  clearLines: <path d="M3 12.5c2-4 5-6 9.5-7M10 10l3.5 3.5M13.5 10L10 13.5" />,
  trash: <path d="M3.5 4.5h9M6 4.5V3h4v1.5M4.8 4.5l.6 8.5h5.2l.6-8.5" />,
  plus: <path d="M8 3.2v9.6M3.2 8h9.6" />,
  minus: <path d="M3.5 8h9" />,
  chevronDown: <path d="M4.5 6.5L8 10l3.5-3.5" />,
  upDown: <path d="M5.5 6.2L8 3.7l2.5 2.5M5.5 9.8L8 12.3l2.5-2.5" />,
  check: <path d="M3.5 8.5l3 3 6-6.5" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  cloud: (
    <path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z" />
  ),
  back: <path d="M9.5 4L5.5 8l4 4" />,
  next: <path d="M6.5 4l4 4-4 4" />,
  warn: (
    <>
      <path d="M8 2.6L14 13H2L8 2.6z" />
      <path d="M8 6.6v3M8 11.3h.01" />
    </>
  ),
  flipH: <path d="M8 2.5v11M3 11l3-6v6H3zM13 11l-3-6v6h3z" />,
  mirror: <path d="M2.5 8h11M5 3l3 3 3-3M5 13l3-3 3 3" />,
  reset: (
    <>
      <path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2L3.5 6" />
      <path d="M3.5 3v3h3" />
    </>
  ),
  alignLeft: <path d="M3 2.5v11M5.5 4.5h7v2.5h-7zM5.5 9h4.5v2.5H5.5z" />,
  alignCenter: <path d="M8 2.5v11M4 4.5h8v2.5H4zM5.5 9h5v2.5h-5z" />,
  distribute: <path d="M3 3v10M13 3v10M6.5 5h3v6h-3z" />,
  group: (
    <>
      <rect height="4" rx="1" width="4" x="2.5" y="2.5" />
      <rect height="4" rx="1" width="4" x="9.5" y="9.5" />
      <path d="M6.5 4.5h3a2 2 0 0 1 2 2v3" />
    </>
  ),
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { readonly name: IconName }) {
  return (
    <svg
      aria-hidden="true"
      className="kit-icon"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.45}
      viewBox="0 0 16 16"
    >
      {PATHS[name]}
    </svg>
  );
}
