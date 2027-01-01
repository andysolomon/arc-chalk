import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from "react";

import type { PhoneSheetHeight, PhoneSheetParts } from "../chrome";
import { SheetHeadEnd } from "../inspector/sheet-head";
import { Icon } from "../kit/icons";
import "./phone.css";

/** A finger moves this far before the sheet or its list takes the drag. */
const CLAIM_PX = 6;
/** A drag this long on the sheet's head puts it away. */
const STEP_PX = 48;
/** A pull on its list is as often a scroll, so it goes further to put it away. */
const PULL_PX = 120;
/** How far ahead a release's speed carries the sheet, in milliseconds. */
const FLING_MS = 80;
/** The fastest a fling is read, in pixels a millisecond. */
const FLING_TOP_SPEED = 2;
/** A finger that rests this long before it lifts has no fling. */
const FLING_REST_MS = 50;
/** The sheet keeps its rows this long while it slides away, as phone.css has it. */
const LEAVE_MS = 420;

interface Drag {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  lastY: number;
  lastT: number;
  /** Pixels a millisecond, down positive. */
  velocity: number;
  claimed: boolean;
  /** Where the sheet's top stood when the drag began, down from its highest. */
  readonly from: number;
  /** How far down puts the sheet clear of the screen. */
  readonly close: number;
  offset: number;
  /** The list the drag began in, which scrolls before the sheet moves. */
  readonly list: HTMLElement | null;
  /** The list was at its top, so a pull down moves the sheet. */
  readonly pulls: boolean;
}

/** Controls that keep their own drags: a slider's handle, a field to type in. */
const OWN_DRAG = "input, textarea, select, [role='slider'], [contenteditable]";

/** How far below its open place the sheet's top stands once closed. */
function closeOffset(sheet: HTMLElement): number {
  const style = getComputedStyle(sheet);
  const gap =
    Number.parseFloat(style.getPropertyValue("--next-sheet-gap")) || 0;
  return sheet.offsetHeight + gap + 2;
}

/** A card of calls, each a row that opens the calls of its kind. */
function SheetCalls({
  calls,
  label,
}: {
  readonly calls: NonNullable<PhoneSheetParts["unitCalls"]>;
  readonly label: string;
}) {
  return (
    <div aria-label={label} className="next-sheet-calls" role="listitem">
      {calls.map((call) => (
        <button
          className="next-sheet-row next-sheet-call"
          data-unit-call={call.id}
          disabled={call.disabled}
          key={call.id}
          onClick={call.onOpen}
          title={call.title}
          type="button"
        >
          <span className="next-sheet-row-role">{call.label}</span>
          <span className="next-sheet-row-job">{call.value}</span>
          <span aria-hidden="true" className="next-sheet-row-go">
            <Icon name="upDown" />
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * The iPhone's floating inspector panel (W-000018, ADR 0110). It stays off the
 * field until opened on "All 11" or one picked item's rows. A drag inside its
 * list scrolls the list. A pull that starts on the head or at the top of the
 * list puts the panel away. So do "Done", the close arrow, and a tap past it.
 */
export function PhoneSheet({
  parts,
  sheetRef,
}: {
  parts: PhoneSheetParts;
  sheetRef: Ref<HTMLElement>;
}) {
  const isOpen =
    !parts.drawing && (parts.height === "all" || parts.height === "man");
  const shown: PhoneSheetHeight = isOpen ? parts.height : "closed";
  const open: "all" | "man" | undefined = !isOpen
    ? undefined
    : shown === "man" && parts.body
      ? "man"
      : "all";
  // Once closed the panel draws nothing, but it slides away with its rows on.
  const [wasOpen, setWasOpen] = useState(open);
  const [leaving, setLeaving] = useState<typeof open>();
  if (open !== wasOpen) {
    setWasOpen(open);
    setLeaving(open ? undefined : wasOpen);
  }
  useEffect(() => {
    if (!leaving) return;
    const gone = globalThis.setTimeout(() => setLeaving(undefined), LEAVE_MS);
    return () => globalThis.clearTimeout(gone);
  }, [leaving]);
  const rows = open ?? leaving;
  const sheet = useRef<HTMLElement>(null);
  const drag = useRef<Drag | undefined>(undefined);
  // The panel in the sheet draws its three dots here, in the sheet's head.
  const [headEnd, setHeadEnd] = useState<HTMLElement | null>(null);

  /** Holds the sheet's top at an offset, under the finger. */
  const hold = (offset: number) => {
    const node = sheet.current;
    if (!node) return;
    node.dataset["moving"] = "true";
    node.style.transform = `translateY(${offset}px)`;
  };
  /** Lets go of the sheet, which springs to where phone.css rests it. */
  const release = () => {
    const node = sheet.current;
    if (!node) return;
    delete node.dataset["moving"];
    node.style.transform = "";
  };

  // The rest of a drag is heard on the window so a quick pull keeps tracking.
  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !isOpen) return;
    const node = event.currentTarget;
    const target = event.target as Element;
    // React brings a press on a popover from the sheet here too, and the
    // popover is not the sheet's to drag.
    if (!node.contains(target)) return;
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
      drag.current = undefined;
      release();
    };
    globalThis.addEventListener("pointermove", onPointerMove);
    globalThis.addEventListener("pointerup", up);
    globalThis.addEventListener("pointercancel", cancel);
    const list = target.closest<HTMLElement>("[data-sheet-list]");
    // Read off the glass, so a sheet caught on its way is held where it is.
    const from = node.getBoundingClientRect().top - node.offsetTop;
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastY: event.clientY,
      lastT: event.timeStamp,
      velocity: 0,
      claimed: false,
      from,
      close: closeOffset(node),
      offset: from,
      list,
      pulls: !list || list.scrollTop <= 0,
    };
  };

  const onPointerMove = (event: PointerEvent) => {
    const held = drag.current;
    if (!held || held.pointerId !== event.pointerId) return;
    if (!held.claimed) {
      const across = Math.abs(event.clientX - held.startX);
      const down = Math.abs(event.clientY - held.startY);
      if (Math.max(across, down) < CLAIM_PX) return;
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

    const { list, close } = held;
    if (list) {
      // A drag up first brings a lowered sheet back to the top, then
      // scrolls the list. A drag down scrolls the list, and moves the sheet
      // only when the list had nowhere to scroll from the start.
      if (dy < 0 && held.offset > 0) {
        const back = Math.max(dy, -held.offset);
        held.offset += back;
        dy -= back;
      }
      if (held.offset <= 0) {
        const before = list.scrollTop;
        list.scrollTop = before - dy;
        dy += list.scrollTop - before;
      }
      if (dy < 0 || !held.pulls) dy = 0;
    }
    held.offset = Math.min(Math.max(held.offset + dy, 0), close);
    hold(held.offset);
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
    release();
    const speed =
      event.timeStamp - held.lastT > FLING_REST_MS
        ? 0
        : Math.max(-FLING_TOP_SPEED, Math.min(FLING_TOP_SPEED, held.velocity));
    const moved = held.offset - held.from;
    const carried = moved + (moved === 0 ? 0 : speed * FLING_MS);
    if (carried > (held.list ? PULL_PX : STEP_PX)) parts.onHeight("closed");
  };

  const withCalls = (words: string) =>
    parts.calls ? `${words} · ${parts.calls}` : words;

  return (
    <div
      className="next-sheet-frame"
      data-open={isOpen ? "true" : undefined}
      ref={sheetRef as Ref<HTMLDivElement>}
    >
      {/* "Done" and "Show the field" do the same from a keyboard. */}
      <div
        aria-hidden="true"
        className="next-sheet-scrim"
        onClick={() => parts.onHeight("closed")}
      />
      <aside
        aria-label="Play inspector"
        className="next-sheet"
        data-height={shown}
        data-rows={rows}
        inert={!isOpen}
        // A mouse that presses on marked words would drag the words, and
        // the browser cancels the sheet's own drag when it does.
        onDragStart={(event) => event.preventDefault()}
        onPointerDown={onPointerDown}
        ref={sheet}
      >
        <span aria-hidden="true" className="next-sheet-grabber" />
        {rows === "all" ? (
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
                onClick={() => parts.onHeight("closed")}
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
                <SheetCalls calls={parts.unitCalls} label="Play call" />
              ) : null}
              {parts.protection ? (
                <div className="next-sheet-calls" role="listitem">
                  {parts.protection}
                </div>
              ) : null}
              {parts.shadowCalls?.length ? (
                <>
                  <p
                    aria-hidden="true"
                    className="next-sheet-row-role next-sheet-calls-title"
                  >
                    Shadow defense
                  </p>
                  <SheetCalls
                    calls={parts.shadowCalls}
                    label="Shadow defense"
                  />
                </>
              ) : null}
              {parts.adjustments ? (
                <div className="next-sheet-calls" role="listitem">
                  {parts.adjustments}
                </div>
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
        ) : rows === "man" ? (
          <div className="next-sheet-columns">
            <Rail parts={parts} />
            <div className="next-sheet-column">
              <div className="next-sheet-head next-sheet-man-head">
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
                <span className="next-sheet-dots" ref={setHeadEnd} />
                <button
                  className="next-sheet-done"
                  onClick={() => parts.onHeight("closed")}
                  type="button"
                >
                  Done
                </button>
              </div>
              {/* Its scroll starts over with each thing picked. */}
              <div
                className="next-sheet-body"
                data-sheet-list=""
                key={parts.picked?.id}
              >
                <SheetHeadEnd value={headEnd}>{parts.body}</SheetHeadEnd>
              </div>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}

/**
 * Down the side of one man's rows, "All 11" and then every man, so the Coach
 * goes from one man to any other in a tap.
 */
function Rail({ parts }: { parts: PhoneSheetParts }) {
  const rail = useRef<HTMLElement>(null);
  // Held sideways the men run past the foot of the sheet. The one picked is
  // brought into view, whether he was picked here or on the field.
  useEffect(() => {
    const node = rail.current;
    const tile = node?.querySelector<HTMLElement>("[aria-current]");
    if (!node || !tile) return;
    const top = tile.offsetTop - node.offsetTop;
    const least = top + tile.offsetHeight - node.clientHeight;
    node.scrollTop = Math.min(Math.max(node.scrollTop, least), top);
  }, [parts.selectedId]);
  return (
    <nav
      aria-label="Men"
      className="next-sheet-rail"
      data-sheet-list=""
      ref={rail}
    >
      <button
        aria-label={`All ${parts.total}`}
        className="next-sheet-rail-tile"
        onClick={parts.onBack}
        type="button"
      >
        <Icon name="formation" />
      </button>
      {parts.rows.map((row) => (
        <button
          aria-current={row.id === parts.selectedId ? "true" : undefined}
          aria-label={`${row.mark}, ${row.role}`}
          className="next-sheet-rail-tile"
          data-job={row.summary === undefined ? undefined : "true"}
          key={row.id}
          onClick={() => parts.onSelectPlayer(row.id)}
          type="button"
        >
          {row.mark}
        </button>
      ))}
    </nav>
  );
}
