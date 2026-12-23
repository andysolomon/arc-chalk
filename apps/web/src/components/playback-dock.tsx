import { useState, type ComponentProps, type RefObject } from "react";

import { PlaybackBar } from "./playback-bar";
import { usePlaybackFold } from "./use-playback-fold";

/**
 * Playback on a desktop's or an iPad's field. At rest it is one round play
 * button in the field's bottom right corner, as on a phone. It opens
 * leftward into the whole bar, and the button stays under the pointer.
 *
 * The phone's pill has no scrubber and this one does, so the mouse over the
 * button or the keyboard on it opens the bar as well. The Coach can then
 * scrub without playing the Play first.
 */
export function PlaybackDock({
  dockRef,
  onPlay,
  ...bar
}: ComponentProps<typeof PlaybackBar> & {
  readonly dockRef: RefObject<HTMLDivElement | null>;
}) {
  const [hovered, setHovered] = useState(false);
  const [open, unfold] = usePlaybackFold({
    clock: bar.clock,
    plan: bar.plan,
    root: dockRef,
    keyboard: dockRef,
    held: hovered,
  });
  return (
    <div
      className="timeline-dock"
      data-open={open ? "true" : "false"}
      ref={dockRef}
    >
      <div
        className="timeline-pill"
        onFocus={(event) => {
          if (event.target.matches(":focus-visible")) unfold();
        }}
        onPointerEnter={(event) => {
          // A finger has no hover, and a drag that crosses the button is
          // about the field.
          if (event.pointerType !== "mouse") return;
          setHovered(true);
          if (event.buttons === 0) unfold();
        }}
        onPointerLeave={() => setHovered(false)}
      >
        <PlaybackBar
          {...bar}
          onPlay={() => {
            // With reduced motion the Play goes straight to its end and
            // never reads as playing, so the press opens the bar as well.
            unfold();
            onPlay();
          }}
        />
      </div>
    </div>
  );
}
