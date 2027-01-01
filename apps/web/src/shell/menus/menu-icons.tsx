/** The marks boards 25 and 26 draw beside menu rows, copied from `primitives.ts` in the Paper kit. */
const PATHS = {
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
  reset: (
    <>
      <path d="M3.5 8a4.5 4.5 0 1 0 1.3-3.2L3.5 6" />
      <path d="M3.5 3v3h3" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.8v3.4l2.4 1.5" />
    </>
  ),
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L13.8 13.8" />
    </>
  ),
  eye: (
    <>
      <path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4z" />
      <circle cx="8" cy="8" r="1.8" />
    </>
  ),
  sidebar: (
    <>
      <rect height="11" rx="2" width="12" x="2" y="2.5" />
      <path d="M6 2.5v11" />
    </>
  ),
  gear: (
    <>
      <circle cx="8" cy="8" r="2.2" />
      <path d="M8 1.8v1.6M8 12.6v1.6M1.8 8h1.6M12.6 8h1.6M3.6 3.6l1.1 1.1M11.3 11.3l1.1 1.1M12.4 3.6l-1.1 1.1M4.7 11.3l-1.1 1.1" />
    </>
  ),
  keyboard: (
    <>
      <rect height="8" rx="1.5" width="13" x="1.5" y="4" />
      <path d="M4 6.5h.01M6.5 6.5h.01M9 6.5h.01M11.5 6.5h.01M5 9.5h6" />
    </>
  ),
  play: <path d="M5 3.5l7 4.5-7 4.5v-9z" />,
  user: (
    <>
      <circle cx="8" cy="5.5" r="2.6" />
      <path d="M3 13.5c.8-2.6 2.8-3.8 5-3.8s4.2 1.2 5 3.8" />
    </>
  ),
  cloud: (
    <path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z" />
  ),
  download: <path d="M8 2.5v8M4.8 7.5L8 10.7l3.2-3.2M3 13.5h10" />,
  present: (
    <>
      <rect height="8" rx="1.5" width="12" x="2" y="3" />
      <path d="M6 13.5h4M8 11v2.5" />
    </>
  ),
  print: (
    <path d="M4.5 5.5V2.5h7v3M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5M4.5 9h7v4.5h-7V9z" />
  ),
  formation: (
    <>
      <circle cx="4" cy="6.8" r="1.6" />
      <circle cx="8" cy="6.8" r="1.6" />
      <circle cx="12" cy="6.8" r="1.6" />
      <circle cx="8" cy="11.4" r="1.6" />
    </>
  ),
  book: (
    <path d="M3 3.2h4.2c1 0 1.8.8 1.8 1.8v8.2c0-.8-.7-1.4-1.6-1.4H3V3.2zM13 3.2H8.8c-1 0-1.8.8-1.8 1.8v8.2c0-.8.7-1.4 1.6-1.4H13V3.2z" />
  ),
  group: (
    <>
      <rect height="4" rx="1" width="4" x="2.5" y="2.5" />
      <rect height="4" rx="1" width="4" x="9.5" y="9.5" />
      <path d="M6.5 4.5h3a2 2 0 0 1 2 2v3" />
    </>
  ),
  link: (
    <>
      <path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.8.8" />
      <path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.8-.8" />
    </>
  ),
  plus: <path d="M8 3.2v9.6M3.2 8h9.6" />,
  minus: <path d="M3.2 8h9.6" />,
  pointer: <path d="M3.5 2.5l9 5.2-4.2 1.1-1.9 4.2-2.9-10.5z" />,
  route: <path d="M3.5 13.5V8.5l6-5M9.5 3.5h3v3" />,
  tree: (
    <path d="M3 2.5v9a1 1 0 0 0 1 1h2M3 7.5h3M8.5 3.5h5M8.5 7.5h5M8.5 12.5h5" />
  ),
  copy: (
    <>
      <rect height="8" rx="1.5" width="8" x="5.5" y="5.5" />
      <path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" />
    </>
  ),
  archive: (
    <>
      <rect height="3" rx="0.8" width="11" x="2.5" y="3" />
      <path d="M3.5 6v5.5a1.2 1.2 0 0 0 1.2 1.2h6.6a1.2 1.2 0 0 0 1.2-1.2V6M6.5 8.7h3" />
    </>
  ),
  trash: <path d="M3.5 4.5h9M6 4.5V3h4v1.5M4.8 4.5l.6 8.5h5.2l.6-8.5" />,
} as const;

export type MenuIconName = keyof typeof PATHS;

export function MenuIcon({ name }: { readonly name: MenuIconName }) {
  return (
    <svg
      aria-hidden="true"
      className="nm-icon"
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
