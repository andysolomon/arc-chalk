/** The icons the controls draw, copied from `primitives.ts` in the Paper kit. */
const PATHS = {
  menu: <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />,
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
  check: <path d="M3.5 8.5l3 3 6-6.5" />,
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  cloud: (
    <path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z" />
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
