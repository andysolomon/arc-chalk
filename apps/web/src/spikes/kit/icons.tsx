/** The icons the two boards use, copied from `primitives.ts` in the design kit. */
const PATHS = {
  menu: <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />,
  sidebar: (
    <>
      <rect x="2" y="2.5" width="12" height="11" rx="2" />
      <path d="M6 2.5v11" />
    </>
  ),
  eye: (
    <>
      <path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4z" />
      <circle cx="8" cy="8" r="1.8" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L13.8 13.8" />
    </>
  ),
  plus: <path d="M8 3.2v9.6M3.2 8h9.6" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  chevronDown: <path d="M4.5 6.5L8 10l3.5-3.5" />,
  check: <path d="M3.5 8.5l3 3 6-6.5" />,
  book: (
    <path d="M3 3.2h4.2c1 0 1.8.8 1.8 1.8v8.2c0-.8-.7-1.4-1.6-1.4H3V3.2zM13 3.2H8.8c-1 0-1.8.8-1.8 1.8v8.2c0-.8.7-1.4 1.6-1.4H13V3.2z" />
  ),
  reset: (
    <>
      <path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2L3.5 6" />
      <path d="M3.5 3v3h3" />
    </>
  ),
  print: (
    <path d="M4.5 5.5V2.5h7v3M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5M4.5 9h7v4.5h-7V9z" />
  ),
  sliders: (
    <>
      <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
      <circle cx="5.5" cy="4.5" r="1.4" fill="currentColor" />
      <circle cx="10.5" cy="8" r="1.4" fill="currentColor" />
      <circle cx="7" cy="11.5" r="1.4" fill="currentColor" />
    </>
  ),
  sun: (
    <>
      <circle cx="8" cy="8" r="2.8" />
      <path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1" />
    </>
  ),
  user: (
    <>
      <circle cx="8" cy="5.5" r="2.6" />
      <path d="M3 13.5c.8-2.6 2.8-3.8 5-3.8s4.2 1.2 5 3.8" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.8v3.4l2.4 1.5" />
    </>
  ),
  info: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 7.2v3.8M8 5h.01" />
    </>
  ),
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
  download: <path d="M8 2.5v8M4.8 7.5L8 10.7l3.2-3.2M3 13.5h10" />,
  cloud: (
    <path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z" />
  ),
  play: <path d="M5 3.5l7 4.5-7 4.5v-9z" />,
  keyboard: (
    <>
      <rect x="1.5" y="4" width="13" height="8" rx="1.5" />
      <path d="M4 6.5h.01M6.5 6.5h.01M9 6.5h.01M11.5 6.5h.01M5 9.5h6" />
    </>
  ),
  gear: (
    <>
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1" />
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
