import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from "react";

import type {
  PhoneSheetHeight,
  PhoneSheetParts,
  PhoneSheetRow,
} from "../chrome";
import { SheetHeadEnd } from "../inspector/sheet-head";
import { Icon } from "../kit/icons";
import "./phone.css";

/**
 * The grabber is 14 px and a row 44 px. The peek and a line in hand both
 * keep one row (ADR 0090), so the field does not refit when a line is
 * picked up. "All 11" is 400 px where the screen has room for it.
 */
const GRABBER = 14;
const HEAD = 44;
const ROW_HEIGHT = GRABBER + HEAD + 1;
const ALL_HEIGHT = 400;
/** "All 11" leaves at least this much of the room to the field. */
const ALL_SHARE = 0.6;

/** A finger moves this far before the sheet or its list takes the drag. */
const CLAIM_PX = 6;
/** A drag this long moves the sheet a height even when it lands near where it began. */
const STEP_PX = 48;
/** How far ahead a release's speed carries the sheet, in milliseconds. */
const FLING_MS = 80;
/** The fastest a fling is read, in pixels a millisecond. */
const FLING_TOP_SPEED = 2;
/** A finger that rests this long before it lifts has no fling. */
const FLING_REST_MS = 50;

type Shown = PhoneSheetHeight | "drawing";

/** One man's rows take about half the room, so the Play stays in view above them. */
const MAN_SHARE = 0.54;

function heightPx(shown: Shown, room: number): number {
  switch (shown) {
    case "drawing":
    case "peek":
      return ROW_HEIGHT;
    case "all":
      return Math.min(ALL_HEIGHT, Math.round(room * ALL_SHARE));
    case "man":
      return Math.max(ROW_HEIGHT, Math.round(room * MAN_SHARE));
  }
}

interface Drag {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  lastY: number;
  lastT: number;
  /** Pixels a millisecond, down positive. */
  velocity: number;
  claimed: boolean;
  /** Where the sheet's top sat when the drag began, as an offset from its highest. */
  readonly from: number;
  offset: number;
  /** The list the drag began in, which scrolls before the sheet moves. */
  readonly list: HTMLElement | null;
}

/** Controls that keep their own drags: a slider's handle, a field to type in. */
const OWN_DRAG = "input, textarea, select, [role='slider'], [contenteditable]";

/**
 * The iPhone's one sheet (W-000018, boards 11, 12, 17 and 44). It never
 * leaves the screen. The grabber and the head move it between the peek,
 * "All 11" and one man's rows; while a line is in hand it keeps one row.
 * A drag inside it scrolls its list, and a drag down with the list at its
 * top moves the sheet. On release it springs to the nearest height, or one
 * height on in the direction of a long drag or a fling.
 */
export function PhoneSheet({
  parts,
  sheetRef,
}: {
  parts: PhoneSheetParts;
  sheetRef: Ref<HTMLElement>;
}) {
  const shown: Shown = parts.drawing ? "drawing" : parts.height;
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  const [room, setRoom] = useState(0);
  // The panel in the sheet draws its three dots here, in the sheet's head.
  const [headEnd, setHeadEnd] = useState<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const read = () => setRoom(node.clientHeight);
    read();
    const watch = new ResizeObserver(read);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);

  const heights: readonly PhoneSheetHeight[] = parts.drawing
    ? []
    : parts.body
      ? ["peek", "all", "man"]
      : ["peek", "all"];
  const rest = room - heightPx(shown, room);

  /** Moves the sheet's top to an offset, springing there unless a finger holds it. */
  const place = useCallback((offset: number, spring: boolean) => {
    const node = sheet.current;
    if (!node) return;
    if (spring) delete node.dataset["moving"];
    else node.dataset["moving"] = "true";
    node.style.transform = `translateY(${offset}px)`;
  }, []);

  // The sheet rests at its height, and the field above gives it the room.
  useLayoutEffect(() => {
    if (!room) return;
    place(rest, true);
    const workspace = frame.current?.closest<HTMLElement>(".workspace");
    workspace?.style.setProperty("--next-sheet-rest", `${room - rest}px`);
    sheet.current?.style.setProperty("--next-sheet-hidden", `${rest}px`);
  }, [place, rest, room, shown]);
  useEffect(() => {
    const workspace = frame.current?.closest<HTMLElement>(".workspace");
    return () => {
      workspace?.style.removeProperty("--next-sheet-rest");
    };
  }, []);

  // The rest of a drag is heard on the window: the first move of a quick
  // drag up already lands past the sheet's top edge.
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !room) return;
    const target = event.target as Element;
    // React brings a press on a popover from the sheet here too, and the
    // popover is not the sheet's to drag.
    if (!event.currentTarget.contains(target)) return;
    if (target.closest(OWN_DRAG)) return;
    const end = () => {
      globalThis.removeEventListener("pointermove", onPointerMove);
      globalThis.removeEventListener("pointerup", up);
      globalThis.removeEventListener("pointercancel", cancel);
    };
    const up = (lifted: PointerEvent) => {
      end();
      onPointerUp(lifted);
    };
    const cancel = () => {
      end();
      onPointerCancel();
    };
    globalThis.addEventListener("pointermove", onPointerMove);
    globalThis.addEventListener("pointerup", up);
    globalThis.addEventListener("pointercancel", cancel);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastY: event.clientY,
      lastT: event.timeStamp,
      velocity: 0,
      claimed: false,
      from: rest,
      offset: rest,
      list: target.closest<HTMLElement>("[data-sheet-list]"),
    };
  };

  const onPointerMove = (event: PointerEvent) => {
    const held = drag.current;
    if (!held || held.pointerId !== event.pointerId) return;
    if (!held.claimed) {
      const across = Math.abs(event.clientX - held.startX);
      const down = Math.abs(event.clientY - held.startY);
      if (Math.max(across, down) < CLAIM_PX) return;
      // A drag across is the chips' own scroll.
      if (across > down) {
        drag.current = undefined;
        return;
      }
      held.claimed = true;
      sheet.current?.setPointerCapture(event.pointerId);
    }
    let dy = event.clientY - held.lastY;
    const dt = Math.max(1, event.timeStamp - held.lastT);
    held.velocity = 0.8 * (dy / dt) + 0.2 * held.velocity;
    held.lastY = event.clientY;
    held.lastT = event.timeStamp;

    const list = held.list;
    if (list) {
      // A drag up first brings a lowered sheet back to its height, then
      // scrolls the list. A drag down scrolls the list back to its top,
      // and only then moves the sheet.
      if (dy < 0 && held.offset > held.from) {
        const back = Math.max(dy, held.from - held.offset);
        held.offset += back;
        dy -= back;
      }
      if (dy !== 0 && held.offset <= held.from) {
        const before = list.scrollTop;
        list.scrollTop = before - dy;
        dy += list.scrollTop - before;
        if (dy < 0) dy = 0;
      }
      if (dy > 0) held.offset += dy;
    } else {
      held.offset += dy;
    }
    const top = room - heightPx(heights.at(-1) ?? shown, room);
    const bottom = room - heightPx(heights[0] ?? shown, room);
    held.offset = Math.min(Math.max(held.offset, top - 80), bottom + 80);
    // Past the highest and the lowest heights the sheet gives a little.
    place(
      held.offset < top
        ? top - Math.sqrt(top - held.offset) * 2
        : held.offset > bottom
          ? bottom + Math.sqrt(held.offset - bottom) * 2
          : held.offset,
      false,
    );
  };

  const onPointerUp = (event: PointerEvent) => {
    const held = drag.current;
    drag.current = undefined;
    if (!held || held.pointerId !== event.pointerId || !held.claimed) return;
    // The press that moved the sheet is not also a tap on what it began
    // on. A click, if one comes, comes in this same task.
    const node = sheet.current;
    if (!node) return;
    const swallow = (click: Event) => {
      click.stopPropagation();
      click.preventDefault();
    };
    node.addEventListener("click", swallow, { capture: true, once: true });
    globalThis.setTimeout(() =>
      node.removeEventListener("click", swallow, { capture: true }),
    );
    if (!heights.length) {
      place(rest, true);
      return;
    }
    const moved = held.offset - held.from;
    const speed =
      event.timeStamp - held.lastT > FLING_REST_MS
        ? 0
        : Math.max(-FLING_TOP_SPEED, Math.min(FLING_TOP_SPEED, held.velocity));
    const aimed = held.offset + speed * FLING_MS;
    const near = (offset: number) =>
      heights.reduce((best, next) =>
        Math.abs(room - heightPx(next, room) - offset) <
        Math.abs(room - heightPx(best, room) - offset)
          ? next
          : best,
      );
    let target = near(aimed);
    const at = heights.indexOf(shown as PhoneSheetHeight);
    if (target === shown && Math.abs(moved) > STEP_PX && at >= 0) {
      const step = moved > 0 ? at - 1 : at + 1;
      target =
        heights[Math.min(heights.length - 1, Math.max(0, step))] ?? target;
    }
    if (target === shown) place(rest, true);
    else parts.onHeight(target);
  };

  const onPointerCancel = () => {
    drag.current = undefined;
    place(rest, true);
  };

  const count = `${parts.assigned} of ${parts.total}`;
  const countId = useId();
  const withJobs = parts.rows.filter(({ summary }) => summary !== undefined);
  const withCalls = (words: string) =>
    parts.calls ? `${words} · ${parts.calls}` : words;

  return (
    // The press-outside check reads the root, so the pager under one man's
    // rows counts as the sheet's.
    <div className="next-sheet-root" ref={sheetRef as Ref<HTMLDivElement>}>
      <div className="next-sheet-frame" ref={frame}>
        <aside
          aria-label="Play inspector"
          className="next-sheet"
          data-height={shown}
          // A mouse that presses on marked words would drag the words, and
          // the browser cancels the sheet's own drag when it does.
          onDragStart={(event) => event.preventDefault()}
          onPointerDown={onPointerDown}
          ref={sheet}
        >
          <span aria-hidden="true" className="next-sheet-grabber" />
          {shown === "drawing" && parts.drawing ? (
            <div className="next-sheet-head">
              <strong className="next-sheet-title">
                {parts.drawing.mark} · {parts.drawing.role}
              </strong>
              <span className="next-sheet-sub">
                Drawing a {parts.drawing.noun}
              </span>
              <span aria-hidden="true" className="next-sheet-caret">
                <Icon name="chevronDown" />
              </span>
            </div>
          ) : shown === "peek" ? (
            <div className="next-sheet-head next-sheet-peek">
              {withJobs.length ? (
                <div
                  aria-label="Men with a job"
                  className="next-sheet-chips"
                  role="group"
                >
                  {withJobs.map((row) => (
                    <button
                      aria-label={`${row.mark}, ${row.summary}`}
                      aria-pressed={row.id === parts.selectedId}
                      className="next-sheet-chip"
                      key={row.id}
                      onClick={() => parts.onSelectPlayer(row.id)}
                      type="button"
                    >
                      <span className="next-sheet-chip-mark">{row.mark}</span>
                      <span className="next-sheet-chip-job">
                        {firstWord(row.summary)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <strong className="next-sheet-title">Assignments</strong>
              )}
              <button
                aria-describedby={countId}
                aria-label={`Show all ${parts.total}`}
                className="next-sheet-more"
                onClick={() => parts.onHeight("all")}
                type="button"
              >
                <span className="next-sheet-count-words" id={countId}>
                  <span>{count}</span>
                  {parts.calls ? <span>{parts.calls}</span> : null}
                </span>
                <Icon name="chevronDown" />
              </button>
            </div>
          ) : shown === "all" || !parts.body ? (
            <>
              <div className="next-sheet-head">
                <strong className="next-sheet-title">All {parts.total}</strong>
                <span className="next-sheet-sub">
                  {withCalls(`${parts.assigned} with a job`)}
                </span>
                <button
                  aria-label="Show the field"
                  className="kit-tile next-phone-tile next-sheet-toggle"
                  data-down="true"
                  onClick={() => parts.onHeight("peek")}
                  type="button"
                >
                  <Icon name="chevronDown" />
                </button>
              </div>
              <div
                aria-label={`All ${parts.total}`}
                className="next-sheet-body next-sheet-list"
                data-sheet-list=""
                role="list"
              >
                {parts.openZones?.map((zone) => (
                  <p
                    aria-label={`Open: ${zone}`}
                    className="next-sheet-row next-sheet-open"
                    key={zone}
                    role="listitem"
                  >
                    <span aria-hidden="true" className="next-sheet-row-mark">
                      !
                    </span>
                    <span className="next-sheet-row-job">{zone}</span>
                    <span className="next-sheet-row-role">Open</span>
                  </p>
                ))}
                {parts.unitCalls?.length ? (
                  <div
                    aria-label="Play call"
                    className="next-sheet-calls"
                    role="listitem"
                  >
                    {parts.unitCalls.map((call) => (
                      <button
                        className="next-sheet-row next-sheet-call"
                        data-unit-call={call.id}
                        disabled={call.disabled}
                        key={call.id}
                        onClick={call.onOpen}
                        title={call.title}
                        type="button"
                      >
                        <span className="next-sheet-row-role">
                          {call.label}
                        </span>
                        <span className="next-sheet-row-job">{call.value}</span>
                        <span aria-hidden="true" className="next-sheet-row-go">
                          <Icon name="back" />
                        </span>
                      </button>
                    ))}
                  </div>
                ) : null}
                {parts.adjustments ? (
                  <div role="listitem">{parts.adjustments}</div>
                ) : null}
                {parts.rows.map((row) => (
                  <div key={row.id} role="listitem">
                    <button
                      aria-current={
                        row.id === parts.selectedId ? "true" : undefined
                      }
                      className="next-sheet-row"
                      data-job={row.summary === undefined ? undefined : "true"}
                      onClick={() => parts.onSelectPlayer(row.id)}
                      type="button"
                    >
                      <span aria-hidden="true" className="next-sheet-row-mark">
                        {row.mark}
                      </span>
                      <span className="next-sheet-row-job">
                        {row.summary ?? "No job yet"}
                      </span>
                      <span className="next-sheet-row-role">{row.role}</span>
                      <span aria-hidden="true" className="next-sheet-row-go">
                        <Icon name="back" />
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="next-sheet-head next-sheet-man-head">
                <button
                  className="next-sheet-back"
                  onClick={parts.onBack}
                  type="button"
                >
                  <Icon name="back" />
                  All {parts.total}
                </button>
                <span className="next-sheet-man">
                  {parts.picked?.mark ? (
                    <span
                      aria-hidden="true"
                      className="next-sheet-row-mark"
                      data-unit={parts.picked.unit}
                    >
                      {parts.picked.mark}
                    </span>
                  ) : null}
                  <strong className="next-sheet-title">
                    {parts.picked?.title}
                  </strong>
                </span>
                <span className="next-sheet-ends">
                  <span className="next-sheet-dots" ref={setHeadEnd} />
                  <button
                    className="next-sheet-done"
                    onClick={() => parts.onHeight("peek")}
                    type="button"
                  >
                    Done
                  </button>
                </span>
              </div>
              {/* Its scroll starts over with each thing picked. */}
              <div
                className="next-sheet-body"
                data-sheet-list=""
                key={parts.picked?.id}
              >
                <SheetHeadEnd value={headEnd}>{parts.body}</SheetHeadEnd>
              </div>
            </>
          )}
        </aside>
      </div>
      {shown === "man" && parts.body ? <Pager parts={parts} /> : null}
    </div>
  );
}

function firstWord(words: string | undefined): string {
  return (words ?? "").split(/[\s·]+/)[0] ?? "";
}

const said = (row: PhoneSheetRow) =>
  row.summary ? `${row.mark} · ${firstWord(row.summary)}` : row.mark;

/** Under one man's rows, the men either side of him (board 12). */
function Pager({ parts }: { parts: PhoneSheetParts }) {
  const index = parts.rows.findIndex(({ id }) => id === parts.selectedId);
  if (index < 0) return null;
  const previous = parts.rows[index - 1];
  const next = parts.rows[index + 1];
  return (
    <div aria-label="Next man" className="next-sheet-pager" role="group">
      <button
        aria-label={previous ? `Previous, ${previous.mark}` : "Previous"}
        className="next-sheet-page"
        disabled={!previous}
        onClick={() => previous && parts.onSelectPlayer(previous.id)}
        type="button"
      >
        {previous ? `‹ ${said(previous)}` : null}
      </button>
      <span className="next-sheet-count">
        {index + 1} of {parts.total}
      </span>
      <button
        aria-label={next ? `Next, ${next.mark}` : "Next"}
        className="next-sheet-page"
        data-end="true"
        disabled={!next}
        onClick={() => next && parts.onSelectPlayer(next.id)}
        type="button"
      >
        {next ? `${said(next)} ›` : null}
      </button>
    </div>
  );
}
