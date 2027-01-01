/**
 * The icons the Share Link page draws, copied from `primitives.ts` in the
 * Paper kit, except `stepBack`, which mirrors `play`. They live here, not in `kit/icons.tsx`, so this page stays
 * self-contained.
 */
const PATHS = {
  play: <path d="M5 3.5l7 4.5-7 4.5v-9z" />,
  pause: <path d="M5.5 3.5v9M10.5 3.5v9" />,
  stepBack: (
    <>
      <path d="M12 3.5L5.5 8l6.5 4.5v-9z" />
      <path d="M3.5 3.5v9" />
    </>
  ),
  link: (
    <>
      <path d="M6.8 9.2a2.6 2.6 0 0 0 3.7 0l2-2a2.6 2.6 0 0 0-3.7-3.7l-.8.8" />
      <path d="M9.2 6.8a2.6 2.6 0 0 0-3.7 0l-2 2a2.6 2.6 0 0 0 3.7 3.7l.8-.8" />
    </>
  ),
  clock: (
    <>
      <circle cx="8" cy="8" r="5.5" />
      <path d="M8 4.8v3.4l2.4 1.5" />
    </>
  ),
  warning: (
    <>
      <path d="M8 2.5l6 10.5H2L8 2.5z" />
      <path d="M8 6.5v3M8 11.3h.01" />
    </>
  ),
  image: (
    <>
      <rect height="10" rx="1.5" width="12" x="2" y="3" />
      <path d="M2.5 11.5l3.5-3.5 2.5 2.5 2-2 3 3" />
      <circle cx="5.6" cy="6.2" r="1" />
    </>
  ),
  film: (
    <>
      <rect height="10" rx="1.5" width="12" x="2" y="3" />
      <path d="M5 3v10M11 3v10M2 6.5h3M2 9.5h3M11 6.5h3M11 9.5h3" />
    </>
  ),
} as const;

export type ShareIconName = keyof typeof PATHS;

export function ShareIcon({
  name,
  className = "kit-icon",
}: {
  readonly name: ShareIconName;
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

/** Chalk's mark: a play triangle on an ink tile. */
export function ShareLogo() {
  return (
    <span aria-hidden="true" className="share-next-logo">
      <svg viewBox="0 0 10 10">
        <polygon points="2,1 9,5 2,9" />
      </svg>
    </span>
  );
}
