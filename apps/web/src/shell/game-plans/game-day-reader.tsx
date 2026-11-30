/**
 * The Game Day reader (#280, W-000020), from the Paper kit's boards 21
 * (iPad) and 20 (iPhone). A coordinator calls Plays from it during a game,
 * so it reads the plan's Prepared Revision: what it shows matches the
 * printed call sheet and wristband, whatever was edited after "Prepare for
 * game". A plan never prepared shows its live version and says so. At
 * 1280 px and wider, board 67 adds "Up next": the next Call drawn small
 * with its note, and the two after it.
 */
import {
  planRows,
  revisionRows,
  type GamePlan,
  type GamePlanRevision,
  type PlayDocument,
  type SectionRows,
} from "@chalk/domain";
import {
  buildRenderScene,
  buildSvgRenderScene,
  type Presentation,
} from "@chalk/render";
import { useEffect, useMemo, useState } from "react";
import {
  Button,
  Heading,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  ToggleButton,
  ToggleButtonGroup,
  type Key,
} from "react-aria-components";

import type { ChalkLibrary } from "../../app/editor-runtime";
import { FieldDiagram } from "../../components/field-diagram";
import { useRoomForNext, type GamePlansLayout } from "./page-layout";

interface ReaderCall {
  readonly key: string;
  readonly sectionIndex: number;
  readonly code: string;
  readonly playId: string;
  readonly name: string;
  readonly note?: string;
  readonly play?: PlayDocument;
}

/** The live Plays an unprepared plan calls, read once the reader opens. */
function useLivePlays(
  library: ChalkLibrary,
  plan: GamePlan,
  needed: boolean,
): ReadonlyMap<string, PlayDocument> {
  const [plays, setPlays] = useState<ReadonlyMap<string, PlayDocument>>(
    () => new Map(),
  );
  const playIds = useMemo(
    () => [...new Set(plan.calls.map(({ playId }) => playId))].join(" "),
    [plan],
  );
  useEffect(() => {
    if (!needed) return;
    let cancelled = false;
    void Promise.all(
      playIds
        .split(" ")
        .filter(Boolean)
        .map(async (playId) => {
          const stored = await library.getPlay(playId).catch(() => undefined);
          return stored && stored.deletedAtMs === undefined
            ? ([playId, stored.document] as const)
            : undefined;
        }),
    ).then((found) => {
      if (cancelled) return;
      setPlays(
        new Map(
          found.filter(
            (entry): entry is readonly [string, PlayDocument] =>
              entry !== undefined,
          ),
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [library, needed, playIds]);
  return plays;
}

function flatten(sections: readonly SectionRows[]): readonly ReaderCall[] {
  return sections.flatMap((section, sectionIndex) =>
    section.calls.map((call) => ({
      key: `${section.sectionId ?? "loose"}:${call.callId}`,
      sectionIndex,
      code: call.code,
      playId: call.playId,
      name: call.name,
      ...(call.note ? { note: call.note } : {}),
      ...(call.play ? { play: call.play } : {}),
    })),
  );
}

function ReaderMark({ name }: { readonly name: "back" | "more" }) {
  return (
    <svg
      aria-hidden="true"
      className="kit-icon"
      fill={name === "more" ? "currentColor" : "none"}
      stroke={name === "more" ? "none" : "currentColor"}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.45}
      viewBox="0 0 16 16"
    >
      {name === "back" ? (
        <path d="M9.5 4L5.5 8l4 4" />
      ) : (
        <>
          <circle cx="3.5" cy="8" r="1.2" />
          <circle cx="8" cy="8" r="1.2" />
          <circle cx="12.5" cy="8" r="1.2" />
        </>
      )}
    </svg>
  );
}

function CallField({
  call,
  formationName,
  presentation,
}: {
  readonly call: ReaderCall;
  readonly formationName?: string;
  readonly presentation?: Presentation;
}) {
  const scene = useMemo(
    () =>
      call.play
        ? buildSvgRenderScene(
            buildRenderScene(
              call.play,
              presentation ? { presentation } : undefined,
            ),
          )
        : undefined,
    [call.play, presentation],
  );
  return (
    <div className="gdr-field">
      {formationName ? (
        <span className="gdr-field-chip">
          <span aria-hidden="true" className="gdr-field-dot" />
          {formationName}
        </span>
      ) : null}
      {scene ? (
        <div className="field-wrap gdr-field-wrap">
          <FieldDiagram scene={scene} />
        </div>
      ) : (
        <p className="gdr-field-empty">
          {call.play === undefined
            ? `${call.name} is not in the library.`
            : null}
        </p>
      )}
    </div>
  );
}

/** The panel beside the field on a desktop: the next Call, drawn, and the two after it. */
function UpNext({
  calls,
  index,
  formationName,
  presentation,
  onChoose,
}: {
  readonly calls: readonly ReaderCall[];
  readonly index: number;
  readonly formationName: (call: ReaderCall) => string | undefined;
  readonly presentation?: Presentation;
  readonly onChoose: (at: number) => void;
}) {
  const next = calls[index + 1];
  const nextPlay = next?.play;
  const scene = useMemo(
    () =>
      nextPlay
        ? buildSvgRenderScene(
            buildRenderScene(
              nextPlay,
              presentation ? { presentation } : undefined,
            ),
          )
        : undefined,
    [nextPlay, presentation],
  );
  const after = calls
    .map((call, at) => ({ call, at }))
    .slice(index + 2, index + 4);
  return (
    <aside aria-label="Up next" className="gdr-next">
      <div className="gdr-next-block">
        <div className="gdr-next-head">
          <span className="gdr-next-title">Up next</span>
          {next ? (
            <span className="gdr-next-where">
              Call {index + 2} of {calls.length}
            </span>
          ) : null}
        </div>
        {next ? (
          <>
            <div className="gdr-next-call">
              <span className="gp-code">{next.code}</span>
              <span className="gdr-next-names">
                <span className="gdr-next-name">{next.name}</span>
                <span className="gdr-next-sub">
                  {formationName(next) ?? "No formation"}
                </span>
              </span>
            </div>
            <div aria-hidden="true" className="gdr-next-field field-wrap">
              {scene ? <FieldDiagram scene={scene} /> : null}
            </div>
            {next.note ? (
              <div className="gdr-note">
                <span className="gdr-note-label">Note</span>
                <span className="gdr-note-text">{next.note}</span>
              </div>
            ) : null}
          </>
        ) : (
          <span className="gdr-next-sub">This is the last call.</span>
        )}
      </div>
      {after.length > 0 ? (
        <div className="gdr-next-block" data-kind="after">
          <span className="gdr-next-label">After that</span>
          {after.map(({ call, at }) => (
            <Button
              className="gdr-list-row"
              key={call.key}
              onPress={() => onChoose(at)}
            >
              <span className="gdr-list-code">{call.code}</span>
              <span className="gdr-list-name">{call.name}</span>
            </Button>
          ))}
        </div>
      ) : null}
    </aside>
  );
}

export function GameDayReader({
  formationOf,
  layout,
  library,
  names,
  onClose,
  onOpenPlay,
  plan,
  presentation,
  revision,
  revisionNumber,
}: {
  /** The Formation a Play stands in: its own source, or the library's match. */
  readonly formationOf: (
    playId: string,
    play: PlayDocument | undefined,
  ) => string | undefined;
  readonly layout: GamePlansLayout;
  readonly library: ChalkLibrary;
  /** What each Play is called now, for a plan read live. */
  readonly names: ReadonlyMap<string, string>;
  readonly onClose: () => void;
  readonly onOpenPlay: (playId: string) => void;
  readonly plan: GamePlan;
  readonly presentation?: Presentation;
  /** The plan's Prepared Revision; absent when the plan was never prepared. */
  readonly revision?: GamePlanRevision;
  readonly revisionNumber?: number;
}) {
  const prepared = revision !== undefined;
  const roomForNext = useRoomForNext();
  const live = useLivePlays(library, plan, !prepared);
  const sections = useMemo(
    () =>
      revision
        ? revisionRows(revision)
        : planRows(
            plan,
            (playId) => live.get(playId),
            (playId) => names.get(playId) ?? live.get(playId)?.name,
          ),
    [live, names, plan, revision],
  );
  const calls = useMemo(() => flatten(sections), [sections]);
  const [chosen, setChosen] = useState(0);
  const index = Math.min(chosen, Math.max(calls.length - 1, 0));
  const call = calls[index];
  const previous = index > 0 ? calls[index - 1] : undefined;
  const next = index < calls.length - 1 ? calls[index + 1] : undefined;
  const formationName = (target: ReaderCall) =>
    formationOf(target.playId, target.play);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        setChosen((at) => Math.max(0, Math.min(at, calls.length - 1) - 1));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setChosen((at) => Math.min(calls.length - 1, at + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [calls.length]);

  const title = revision?.plan.name ?? plan.name;
  const position =
    calls.length === 0 ? "No calls" : `Call ${index + 1} of ${calls.length}`;
  const where = prepared
    ? revisionNumber === undefined
      ? "Prepared"
      : `Revision ${revisionNumber}`
    : "Not prepared";

  const label = (target: ReaderCall) =>
    target.code ? target.code : target.name;
  const stepButtons = (
    <>
      <Button
        aria-label={previous ? `Previous call, ${previous.name}` : undefined}
        className="gp-button"
        isDisabled={!previous}
        onPress={() => setChosen(index - 1)}
      >
        ‹ {previous ? label(previous) : "Previous"}
      </Button>
      <Button
        aria-label={next ? `Next call, ${next.name}` : undefined}
        className="gp-button"
        data-kind="primary"
        isDisabled={!next}
        onPress={() => setChosen(index + 1)}
      >
        {next ? `${next.code ? `${next.code} ` : ""}${next.name} ›` : "Next ›"}
      </Button>
    </>
  );

  const head = call ? (
    <div className="gdr-call-head">
      <span className="gdr-code">{call.code}</span>
      <div className="gdr-call-title">
        <Heading className="gdr-call-name" level={2}>
          {call.name}
        </Heading>
        <span className="gdr-call-sub">
          {formationName(call) ?? "No formation"}
        </span>
      </div>
      {call.play?.playType ? (
        <span className="gdr-pill" data-unit={call.play.unit}>
          {call.play.playType.name}
        </span>
      ) : null}
    </div>
  ) : null;

  const note = call ? (
    <div className="gdr-note">
      <span className="gdr-note-label">Note</span>
      <span className="gdr-note-text">{call.note || "No note"}</span>
    </div>
  ) : null;

  const notice = prepared ? null : (
    <p className="gdr-notice" role="status">
      This plan is not prepared, so you are reading its live version. Prepare
      for game to freeze it for the sideline.
    </p>
  );

  const bar = (
    <header className="gdr-bar">
      <Button
        aria-label="Back to Game Plans"
        className="gp-tile"
        onPress={onClose}
      >
        <ReaderMark name="back" />
      </Button>
      <div className="gdr-bar-title">
        <Heading className="gdr-bar-name" level={1}>
          {title}
        </Heading>
        <span className="gdr-bar-sub">
          {position} · {where}
        </span>
      </div>
      <MenuTrigger>
        <Button aria-label="More" className="gp-tile">
          <ReaderMark name="more" />
        </Button>
        <Popover className="gp-popover" offset={4} placement="bottom end">
          <Menu
            aria-label="More"
            className="gp-menu"
            disabledKeys={call ? [] : ["open"]}
            onAction={(key) => {
              if (key === "open" && call) onOpenPlay(call.playId);
              if (key === "back") onClose();
            }}
          >
            <MenuItem className="gp-menu-row" id="open">
              Open this Play in the editor
            </MenuItem>
            <MenuItem className="gp-menu-row" id="back">
              Back to Game Plans
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
    </header>
  );

  const empty = (
    <div className="gdr-empty">
      <Heading className="gdr-empty-title" level={2}>
        No calls yet
      </Heading>
      <span className="gdr-empty-text">
        Add calls to this plan, then come back to call them.
      </span>
    </div>
  );

  if (layout === "phone") {
    const current = call?.sectionIndex ?? 0;
    return (
      <div
        className="gdr"
        data-layout="phone"
        role="region"
        aria-label="Game Day reader"
      >
        {bar}
        {notice}
        {sections.length > 1 ? (
          <div className="gdr-sections">
            <ToggleButtonGroup
              aria-label="Sections"
              className="kit-segmented gdr-segmented"
              disallowEmptySelection
              onSelectionChange={(keys: Set<Key>) => {
                const [key] = keys;
                const target = calls.findIndex(
                  ({ sectionIndex }) => String(sectionIndex) === String(key),
                );
                if (target >= 0) setChosen(target);
              }}
              selectedKeys={[String(current)]}
              selectionMode="single"
            >
              {sections.map((section, sectionIndex) => (
                <ToggleButton
                  className="kit-segment"
                  id={String(sectionIndex)}
                  isDisabled={section.calls.length === 0}
                  key={section.sectionId ?? "loose"}
                >
                  <span className="gdr-segment-name">{section.name}</span>
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </div>
        ) : null}
        {call ? (
          <>
            {head}
            <CallField
              call={call}
              presentation={presentation}
              {...(formationName(call)
                ? { formationName: formationName(call) }
                : {})}
            />
            {note}
            <div className="gdr-steps">{stepButtons}</div>
          </>
        ) : (
          empty
        )}
      </div>
    );
  }

  return (
    <div
      className="gdr"
      data-layout={layout}
      role="region"
      aria-label="Game Day reader"
    >
      {bar}
      <div className="gdr-body">
        <nav aria-label="Calls" className="gdr-list">
          {sections.map((section, sectionIndex) => (
            <div
              className="gdr-list-section"
              key={section.sectionId ?? "loose"}
            >
              <div className="gdr-list-head">
                <span>{section.name}</span>
                <span>{section.calls.length}</span>
              </div>
              {calls.map((entry, at) =>
                entry.sectionIndex === sectionIndex ? (
                  <Button
                    aria-current={at === index ? "true" : undefined}
                    className="gdr-list-row"
                    key={entry.key}
                    onPress={() => setChosen(at)}
                  >
                    <span className="gdr-list-code">{entry.code}</span>
                    <span className="gdr-list-name">{entry.name}</span>
                  </Button>
                ) : null,
              )}
            </div>
          ))}
        </nav>
        <main className="gdr-main">
          {notice}
          {call ? (
            <>
              <div className="gdr-main-head">
                {head}
                {stepButtons}
              </div>
              <CallField
                call={call}
                presentation={presentation}
                {...(formationName(call)
                  ? { formationName: formationName(call) }
                  : {})}
              />
              <div className="gdr-main-foot">{note}</div>
            </>
          ) : (
            empty
          )}
        </main>
        {layout === "desk" && roomForNext && call ? (
          <UpNext
            calls={calls}
            formationName={formationName}
            index={index}
            onChoose={setChosen}
            {...(presentation ? { presentation } : {})}
          />
        ) : null}
      </div>
    </div>
  );
}
