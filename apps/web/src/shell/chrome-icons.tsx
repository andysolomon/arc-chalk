/** The editor chrome's icons that the kit's `icons.tsx` does not carry, copied from `primitives.ts` in the Paper kit. */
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
