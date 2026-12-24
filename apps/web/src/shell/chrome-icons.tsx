/**
 * The editor chrome's icons that the kit's `icons.tsx` does not carry. The
 * sidebar, eye, close and user marks are copied from `primitives.ts` in the
 * Paper kit; the rest are drawn to match (ADR 0094).
 */
const PATHS = {
  sidebar: (
    <>
      <rect height="11" rx="2" width="12" x="2" y="2.5" />
      <path d="M6 2.5v11" />
    </>
  ),
  eye: (
    <>
      <path d="M1.5 8s2.4-4 6.5-4 6.5 4 6.5 4-2.4 4-6.5 4-6.5-4-6.5-4z" />
      <circle cx="8" cy="8" r="1.8" />
    </>
  ),
  close: <path d="M4 4l8 8M12 4l-8 8" />,
  filter: <path d="M2.5 4.5h11M4.8 8h6.4M6.9 11.5h2.2" />,
  compose: (
    <>
      <path d="M7.5 3H4.2A1.7 1.7 0 0 0 2.5 4.7v7.1a1.7 1.7 0 0 0 1.7 1.7h7.1a1.7 1.7 0 0 0 1.7-1.7V8.5" />
      <path d="M12 2.3l1.7 1.7-5.4 5.4-2.2.5.5-2.2L12 2.3z" />
    </>
  ),
  details: (
    <>
      <rect height="11" rx="2" width="12" x="2" y="2.5" />
      <path d="M8.5 5.3h2.7v3.4H8.5z" />
    </>
  ),
  bottomPanel: (
    <>
      <rect height="11" rx="2" width="12" x="2" y="2.5" />
      <path d="M2 10h12" />
    </>
  ),
  rightPanel: (
    <>
      <rect height="11" rx="2" width="12" x="2" y="2.5" />
      <path d="M10 2.5v11" />
    </>
  ),
  user: (
    <>
      <circle cx="8" cy="5.5" r="2.6" />
      <path d="M3 13.5c.8-2.6 2.8-3.8 5-3.8s4.2 1.2 5 3.8" />
    </>
  ),
} as const;

export type ChromeIconName = keyof typeof PATHS;

export function ChromeIcon({ name }: { readonly name: ChromeIconName }) {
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
