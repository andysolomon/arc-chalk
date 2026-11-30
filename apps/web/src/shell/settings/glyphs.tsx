/** The marks Settings draws, copied from `ICONS` in the Paper kit's `primitives.ts`. */
const PATHS = {
  field: (
    <>
      <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
      <circle cx="5.5" cy="4.5" fill="currentColor" r="1.4" />
      <circle cx="10.5" cy="8" fill="currentColor" r="1.4" />
      <circle cx="7" cy="11.5" fill="currentColor" r="1.4" />
    </>
  ),
  playbook: (
    <path d="M3 3.2h4.2c1 0 1.8.8 1.8 1.8v8.2c0-.8-.7-1.4-1.6-1.4H3V3.2zM13 3.2H8.8c-1 0-1.8.8-1.8 1.8v8.2c0-.8.7-1.4 1.6-1.4H13V3.2z" />
  ),
  history: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.8v3.4l2.4 1.5" />
    </>
  ),
  print: (
    <path d="M4.5 5.5V2.5h7v3M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5M4.5 9h7v4.5h-7V9z" />
  ),
  appearance: (
    <>
      <circle cx="8" cy="8" r="2.8" />
      <path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1 1M11.2 11.2l1 1M12.2 3.8l-1 1M4.8 11.2l-1 1" />
    </>
  ),
  account: (
    <>
      <circle cx="8" cy="5.5" r="2.6" />
      <path d="M3 13.5c.8-2.6 2.8-3.8 5-3.8s4.2 1.2 5 3.8" />
    </>
  ),
  about: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 7.2v3.8M8 5h.01" />
    </>
  ),
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  back: <path d="M9.5 4L5.5 8l4 4" />,
  chevronRight: <path d="M6.5 4.5L10 8l-3.5 3.5" />,
  check: <path d="M3.5 8.5l3 3 6-6.5" />,
  passkey: (
    <>
      <circle cx="5.3" cy="8" r="2.6" />
      <path d="M7.9 8h6M11.6 8v2.2M13.9 8v1.6" />
    </>
  ),
  download: <path d="M8 2.5v8M4.8 7.5L8 10.7l3.2-3.2M3 13.5h10" />,
  warning: (
    <>
      <path d="M8 2.5l6 10.5H2L8 2.5z" />
      <path d="M8 6.5v3M8 11.3h.01" />
    </>
  ),
  cloud: (
    <path d="M4.5 12a2.8 2.8 0 0 1-.3-5.6A3.8 3.8 0 0 1 11.6 6a3 3 0 0 1 .2 6H4.5z" />
  ),
} as const;

export type GlyphName = keyof typeof PATHS;

export function Glyph({
  name,
  className = "kit-icon",
}: {
  readonly name: GlyphName;
  readonly className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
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
