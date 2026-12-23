/** The mark on a round play button. One path fades into the other. */
export function PlayPauseIcon({ playing }: { readonly playing: boolean }) {
  return (
    <svg aria-hidden="true" className="play-pause-icon" viewBox="0 0 16 16">
      <path
        d="M5.5 3.8l6.5 4.2-6.5 4.2z"
        data-shown={playing ? "false" : "true"}
      />
      <path d="M5.5 4v8M10.5 4v8" data-shown={playing ? "true" : "false"} />
    </svg>
  );
}
