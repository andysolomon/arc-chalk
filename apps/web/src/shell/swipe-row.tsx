import { useCallback, useRef, useState, type ReactNode } from "react";

import { useDismissOnPressOutside } from "../components/page-press";
import { MenuIcon, type MenuIconName } from "./menus/menu-icons";
import "./swipe-row.css";

export interface SwipeAction {
  readonly icon: MenuIconName;
  /** The word under the button. */
  readonly label: string;
  /** What a screen reader says, which names the row too. */
  readonly name: string;
  readonly onPress: () => void | Promise<void>;
}

/** The room the two buttons take, and the second one's share of it. */
const ACTIONS = 116;
const SECOND = 52;
/** How far a finger moves before it is a swipe and not a tap. */
const SLOP = 8;
/** How long the row takes to slide. `swipe-row.css` has the same time. */
const SLIDE_MS = 180;

/** A swipe this far across a row runs its first action when let go. */
const fullSwipe = (width: number) => Math.max(ACTIONS + 48, width / 2);

/**
 * A row a finger swipes to the left, as T3 Code's threads are (ADR 0117).
 * A short swipe stops with two buttons showing. A full one stretches the
 * first button over the second, and runs it when the finger lifts. A mouse
 * swipes nothing: what the buttons do is in the row's "⋯" too.
 */
export function SwipeRow({
  first,
  second,
  children,
}: {
  readonly first: SwipeAction;
  readonly second: SwipeAction;
  readonly children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    readonly id: number;
    readonly x: number;
    readonly y: number;
    /** How far the row was already open. */
    readonly from: number;
    /** The finger has gone far enough sideways to be a swipe. */
    swiping: boolean;
  }>(undefined);
  /** How far the row has slid to the left, in px. */
  const [shift, setShift] = useState(0);
  const [held, setHeld] = useState(false);
  const [full, setFull] = useState(false);
  const open = shift > 0;

  // A press anywhere else puts an open row back.
  useDismissOnPressOutside(open, [frame], () => setShift(0));

  /**
   * Keeps a swipe from the browser. Chromium takes the end of one for a fling,
   * and drops a tap that comes while it thinks the page is still moving.
   * React's own listener is passive and cannot say no.
   */
  const keepSwipe = useCallback((slide: HTMLDivElement) => {
    const keep = (event: TouchEvent) => {
      if (drag.current?.swiping && event.cancelable) event.preventDefault();
    };
    slide.addEventListener("touchmove", keep, { passive: false });
    return () => slide.removeEventListener("touchmove", keep);
  }, []);

  const width = () => frame.current?.offsetWidth ?? 0;

  /** The row leaves the list, then the action runs. A row still here comes back. */
  const runFirst = async () => {
    setFull(true);
    setShift(width());
    await new Promise((done) => setTimeout(done, SLIDE_MS));
    try {
      await first.onPress();
    } finally {
      setFull(false);
      setShift(0);
    }
  };

  const letGo = (lifted: boolean) => {
    const { current } = drag;
    drag.current = undefined;
    setHeld(false);
    if (!current?.swiping) return;
    if (lifted && full) {
      void runFirst();
      return;
    }
    setFull(false);
    const enough = current.from > 0 ? ACTIONS * 0.75 : ACTIONS * 0.3;
    setShift(shift > enough ? ACTIONS : 0);
  };

  return (
    <div className="swipe-row" ref={frame}>
      <div
        className="swipe-row-slide"
        data-held={held ? "true" : undefined}
        data-open={open ? "true" : undefined}
        // A tap on an open row puts it back. This waits for the click, since
        // the row under it would take a click that came after it had closed.
        onClick={(event) => {
          if (open && event.target === event.currentTarget) setShift(0);
        }}
        onPointerCancel={() => letGo(false)}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" || !event.isPrimary || full) return;
          // React hands on a press in the row's menu, which is drawn elsewhere.
          const { currentTarget, target } = event;
          if (!(target instanceof Node && currentTarget.contains(target))) {
            return;
          }
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            from: shift,
            swiping: false,
          };
        }}
        onPointerMove={(event) => {
          const { current } = drag;
          if (!current || current.id !== event.pointerId) return;
          const across = event.clientX - current.x;
          if (!current.swiping) {
            const down = Math.abs(event.clientY - current.y);
            if (down > SLOP && down > Math.abs(across)) {
              drag.current = undefined;
              return;
            }
            if (Math.abs(across) <= SLOP) return;
            current.swiping = true;
            setHeld(true);
            try {
              // The row has the finger now, so "⋯" under it is not pressed.
              event.currentTarget.setPointerCapture(event.pointerId);
            } catch {
              // The finger has already lifted, and there is nothing to hold.
            }
          }
          const next = Math.min(width(), Math.max(0, current.from - across));
          setShift(next);
          setFull(next >= fullSwipe(width()));
        }}
        onPointerUp={() => letGo(true)}
        ref={keepSwipe}
        style={shift > 0 ? { transform: `translateX(${-shift}px)` } : undefined}
      >
        {children}
      </div>
      {open ? (
        <div
          className="swipe-row-actions"
          data-full={full ? "true" : undefined}
          data-held={held ? "true" : undefined}
          style={{ opacity: Math.min(1, shift / ACTIONS) }}
        >
          <button
            aria-label={first.name}
            className="swipe-row-action"
            data-kind="first"
            onClick={() => void runFirst()}
            style={{ width: Math.max(SECOND, shift - (ACTIONS - SECOND)) }}
            type="button"
          >
            <span className="swipe-row-pill">
              <MenuIcon name={first.icon} />
            </span>
            {first.label}
          </button>
          <button
            aria-label={second.name}
            className="swipe-row-action"
            data-kind="second"
            onClick={() => {
              setShift(0);
              void second.onPress();
            }}
            style={{ width: SECOND }}
            type="button"
          >
            <span className="swipe-row-pill">
              <MenuIcon name={second.icon} />
            </span>
            {second.label}
          </button>
        </div>
      ) : null}
    </div>
  );
}
