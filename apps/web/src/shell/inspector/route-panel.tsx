/**
 * A line's panel (ADR 0108): whose it is at the head, the call it is, and the
 * line itself drawn to scale with its numbers on it. Under the picture is what
 * a Coach writes on a route, all in view: the read, the call, the cue and the
 * note. How it is timed and how it is drawn fold, and say what is set. A
 * motion has a type and what he is doing at the snap in place of the picture.
 */
import {
  handednessOf,
  isLineman,
  isQuarterback,
  lineKindNames,
  lineKindWord,
  manCallName,
  motionAtSnap,
  motionCallByKey,
  quickCallName,
  resolvePathTiming,
  routePresetNames,
  snapSpotOf,
  type MovementPath,
  type Player,
} from "@chalk/domain";
import {
  canAddRouteChoice,
  canHezzyAt,
  MAX_ROUTE_CHOICES_PER_BREAK,
  ROUTE_COACHING_LIMITS,
  setRouteTimingCommand,
} from "@chalk/editor";
import { Button } from "react-aria-components";

import {
  endingChoices,
  lineStyleChoices,
  quarterbackPassCalls,
  quarterbackRunCalls,
  routeColorChoices,
} from "../../components/inspector-choices";
import type { RoutePanelProps } from "../chrome";
import { AddRow, SegmentedControl } from "../kit/controls";
import { Icon, type IconName } from "../kit/icons";
import { Slider } from "../kit/slider";
import { BlockTiles } from "./block-tiles";
import { DefenderMap } from "./defender-map";
import { LineProfile } from "./line-profile";
import {
  ActionRow,
  ButtonRow,
  CallGrid,
  FollowedScrub,
  More,
  MoreActs,
  NextMan,
  NextPanel,
  Opened,
  PanelHead,
  PlainButton,
  ReadOrder,
  ReadWell,
  Swatches,
  TextWell,
} from "./panel-parts";
import { RouteTree } from "./route-tree";

/** A delay is kept in beats of 400 ms; the well says it in seconds. */
const SECONDS_PER_BEAT = 0.4;
/** The slowest and fastest a man runs his line, against his own pace. */
const SPEED = { min: 0.5, max: 2 } as const;

type Ending = MovementPath["style"]["ending"];

/** Each ending as its button draws it, the way the field does. */
const ENDING_ICONS: Readonly<Record<Ending, IconName>> = {
  arrow: "endArrow",
  dot: "endDot",
  bar: "endStop",
  bubble: "endZone",
  hook: "endCurl",
  diamond: "endRead",
  square: "endLand",
  chevron: "endContinue",
  none: "endNone",
};
/** What a drawn route ends in on a coach's card, which the panel shows first. */
const ROUTE_ENDINGS: readonly Ending[] = ["arrow", "dot", "bar"];
const otherEndings = endingChoices.filter(
  ({ ending }) => !ROUTE_ENDINGS.includes(ending),
);

/**
 * The timing of a line, for its folded row: what a Coach set, or when a line
 * that runs on its kind's own timing leaves.
 */
function timingWords(path: MovementPath, owner: Player | undefined): string {
  const { timing, ...untimed } = path;
  const now = resolvePathTiming(path, owner);
  const own = resolvePathTiming(untimed, owner);
  const seconds = (ms: number) => `${Number((ms / 1000).toFixed(1))} s`;
  const set = [
    now.delayMs !== own.delayMs && `${seconds(now.delayMs)} delay`,
    now.speedMultiplier !== own.speedMultiplier &&
      `${now.speedMultiplier.toFixed(1)}×`,
    now.holdMs !== own.holdMs && `${seconds(now.holdMs)} hold`,
  ].filter(Boolean);
  if (timing !== undefined && set.length > 0) return set.join(" · ");
  return now.delayMs === 0 ? "On the snap" : `${seconds(now.delayMs)} delay`;
}

const nameOfEnding = (ending: Ending) =>
  endingChoices.find((each) => each.ending === ending)?.name ?? "None";
const nameOfLine = (line: MovementPath["style"]["line"]) =>
  lineStyleChoices.find((each) => each.line === line)?.name ?? "Solid";

export function RoutePanel(props: RoutePanelProps) {
  const { backLabel, lineTitle, next, onDeselect, ownerLetter, path } = props;
  const called = routePresetNames.find(
    ({ key }) => key === props.quickCalls?.running,
  )?.name;
  const scope =
    props.segmentIndex !== undefined
      ? `Segment ${props.segmentIndex}`
      : props.branchIndex !== undefined
        ? `Branch ${props.branchIndex + 1}`
        : undefined;
  const kind = lineTitle ?? lineKindWord(path);
  // "X · Slant", and "X · Alternate 1 · Curl" for another he could run.
  const title = [
    ownerLetter,
    called === undefined || kind !== lineKindWord(path) ? kind : undefined,
    called,
    scope,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <NextPanel
      foot={
        next.step ? (
          <NextMan onStep={next.onStep} step={next.step} />
        ) : undefined
      }
      head={
        <PanelHead
          aside={scope}
          backLabel={backLabel}
          letter={ownerLetter}
          name={next.role || "Player"}
          onBack={onDeselect}
          unit={next.owner?.unit}
        >
          <LineDots {...props} title={title} />
        </PanelHead>
      }
      label={`${title} panel`}
      of={path.id}
    >
      {path.kind === "motion" ? (
        <MotionDetails {...props} />
      ) : (
        <LineDetails {...props} />
      )}
    </NextPanel>
  );
}

/** What is done to a line once, behind the three dots. */
function LineDots({
  branchIndex,
  onDelete,
  onFlip,
  onRemoveChoice,
  onStraighten,
  path,
  title,
}: RoutePanelProps & { readonly title: string }) {
  const line =
    branchIndex === undefined
      ? path.points
      : (path.branches[branchIndex]?.points ?? path.points);
  const kind =
    path.kind === "route" || path.kind === "motion" || path.kind === "block"
      ? path.kind
      : "line";
  return (
    <More name={title}>
      {(close) => {
        const run = (act: () => void) => () => {
          close();
          act();
        };
        return (
          <MoreActs>
            <ActionRow onPress={run(onFlip)}>Flip</ActionRow>
            <ActionRow
              isDisabled={line.every(({ control }) => control === undefined)}
              onPress={run(onStraighten)}
            >
              Straighten
            </ActionRow>
            {branchIndex === undefined ? null : (
              <ActionRow onPress={run(onRemoveChoice)} tone="danger">
                Remove this choice
              </ActionRow>
            )}
            <ActionRow keys="⌫" onPress={run(onDelete)} tone="danger">
              {`Remove ${kind}`}
            </ActionRow>
          </MoreActs>
        );
      }}
    </More>
  );
}

/**
 * The call the line is, which opens the picture his own panel has. A line
 * nobody calls by name, such as the ball's flight, only says what it is.
 */
function LineCall({ lineTitle, next, path, quickCalls }: RoutePanelProps) {
  const { document, owner } = next;
  const kind = lineTitle ?? lineKindWord(path);
  if (!quickCalls || !owner) return <ReadWell prefix="Line" value={kind} />;
  const running = new Set(quickCalls.running ? [quickCalls.running] : []);
  const called =
    manCallName(document, path) ??
    quickCalls.calls.find(({ key }) => running.has(key))?.name ??
    // A block drawn before its key was kept is still known by its shape.
    quickCallName(path);
  // "Dig" and "Man on Z" say what kind of line they are.
  const isPlain =
    called !== undefined && (kind === "Route" || called.startsWith(kind));
  return (
    <Opened
      className="next-call-opened"
      label={`Change ${kind.toLowerCase()}`}
      trigger={
        <Button
          aria-label={`${kind}: ${called ?? "Drawn by hand"}`}
          className="next-line-call-picker"
        >
          {isPlain ? null : <span className="next-well-prefix">{kind}</span>}
          <span className="next-well-value">{called ?? "Drawn by hand"}</span>
          <Icon name="chevronDown" />
        </Button>
      }
    >
      {(close) => {
        const onApply = (key: string) => {
          close();
          quickCalls.onApply(key);
        };
        if (path.kind === "block") {
          return (
            <BlockTiles
              document={document}
              onApply={onApply}
              player={owner}
              running={running}
            />
          );
        }
        if (path.kind !== "route") {
          return (
            <DefenderMap
              calls={quickCalls.calls}
              onApply={onApply}
              running={running}
              side={owner.position.lateralYards < 0 ? "left" : "right"}
            />
          );
        }
        if (isQuarterback(document, owner)) {
          return (
            <>
              <span aria-hidden="true" className="next-field-label">
                Pass
              </span>
              <CallGrid
                calls={quarterbackPassCalls}
                label="Quick pass calls"
                onApply={onApply}
                running={running}
              />
              <span aria-hidden="true" className="next-field-label">
                Run
              </span>
              <CallGrid
                calls={quarterbackRunCalls}
                label="Quick run calls"
                onApply={onApply}
                running={running}
              />
            </>
          );
        }
        return (
          <RouteTree
            calls={quickCalls.calls}
            onApply={onApply}
            outward={handednessOf(snapSpotOf(document, owner.id)).outward}
            running={running}
          />
        );
      }}
    </Opened>
  );
}

/** What a Coach writes on a line: what it is called, and a note on it. */
function Words({
  field,
  label,
  placeholder,
  prefix,
  coaching,
  onCoaching,
  onCoachingCommitted,
}: RoutePanelProps & {
  readonly field: "assignment" | "conversion" | "coachingNote";
  readonly label: string;
  readonly placeholder?: string;
  readonly prefix: string;
}) {
  return (
    <TextWell
      label={label}
      maxLength={ROUTE_COACHING_LIMITS[field]}
      onChange={(value) => onCoaching(field, value)}
      onCommit={() => onCoachingCommitted(field)}
      prefix={prefix}
      value={coaching[field]}
      {...(placeholder ? { placeholder } : {})}
    />
  );
}

/** A hezzy at the break picked, while it is not where his route ends. */
function Hezzy({ branchIndex, nodeIndex, onHezzy, path }: RoutePanelProps) {
  if (nodeIndex === undefined || !canHezzyAt(path, nodeIndex, branchIndex)) {
    return null;
  }
  const line =
    branchIndex === undefined
      ? path.points
      : path.branches[branchIndex]?.points;
  return (
    <Button
      aria-pressed={line?.[nodeIndex]?.hezzy === true}
      className="next-call"
      onPress={onHezzy}
    >
      Hezzy at this break
    </Button>
  );
}

/** A route, a block or a defender's line. */
function LineDetails(props: RoutePanelProps) {
  const {
    branchIndex,
    coaching,
    forks = true,
    next,
    nodeIndex,
    onAddChoice,
    onCoaching,
    onCoachingCommitted,
    onStyle,
    onToggle,
    open,
    path,
    segmentIndex,
  } = props;
  const lastNode = path.points.length - 1;
  const forkAt = Math.max(0, Math.min(lastNode, nodeIndex ?? lastNode));
  const canFork = canAddRouteChoice(path, forkAt);
  const isRoute = path.kind === "route";
  const isRunner =
    next.owner !== undefined &&
    next.owner.unit !== "defense" &&
    !isLineman(next.owner);
  const line =
    branchIndex === undefined
      ? path.points
      : path.branches[branchIndex]?.points;
  const style =
    (branchIndex === undefined
      ? undefined
      : path.branches[branchIndex]?.style) ?? path.style;
  const legStyle =
    segmentIndex === undefined ? undefined : line?.[segmentIndex]?.segmentStyle;
  // The last leg ends the way the line does. An earlier one runs into the next
  // leg, with no mark unless it was given one.
  const isEarlierLeg =
    segmentIndex !== undefined &&
    line !== undefined &&
    segmentIndex < line.length - 1;
  const shown = {
    line: legStyle?.line ?? style.line,
    ending: isEarlierLeg ? (legStyle?.ending ?? "none") : style.ending,
  };
  const fold = (id: string) => ({
    isExpanded: open[id] ?? false,
    onExpandedChange: () => onToggle(id),
  });
  return (
    <>
      <LineCall {...props} />
      <LineProfile
        branchIndex={branchIndex}
        document={next.document}
        edit={next.edit}
        endGesture={next.endGesture}
        nodeIndex={nodeIndex}
        owner={next.owner}
        path={path}
        segmentIndex={segmentIndex}
      />
      <Hezzy {...props} />
      {isRoute ? (
        <div aria-label="Ending" className="next-calls" role="group">
          {ROUTE_ENDINGS.map((ending) => (
            <Button
              aria-pressed={shown.ending === ending}
              className="next-call next-ending"
              key={ending}
              onPress={() => onStyle({ ending })}
            >
              <Icon name={ENDING_ICONS[ending]} />
              {nameOfEnding(ending)}
            </Button>
          ))}
        </div>
      ) : null}
      {isRoute || coaching.readOrder !== "" ? (
        <ReadOrder
          onChange={(read) => {
            onCoaching("readOrder", read);
            onCoachingCommitted("readOrder");
          }}
          value={coaching.readOrder}
        />
      ) : null}
      <Words {...props} field="assignment" label="Assignment" prefix="Call" />
      {isRoute || coaching.conversion !== "" ? (
        <Words
          {...props}
          field="conversion"
          label="Conversion"
          placeholder="vs man / vs zone"
          prefix="Cue"
        />
      ) : null}
      <Words
        {...props}
        field="coachingNote"
        label="Coaching note"
        prefix="Note"
      />
      <AddRow
        {...fold("next-route-timing")}
        summary={timingWords(path, next.owner)}
        title="Timing"
      >
        <Timing {...props} />
      </AddRow>
      <AddRow
        {...fold("next-route-style")}
        summary={`${nameOfLine(shown.line)}, ${nameOfEnding(shown.ending).toLowerCase()}`}
        title="Line"
      >
        <LineStyle {...props} color={style.color} shown={shown} />
      </AddRow>
      {isRoute && forks && isRunner ? (
        <>
          <ButtonRow>
            <PlainButton isDisabled={!canFork} onPress={onAddChoice}>
              Add choice branch
            </PlainButton>
            <PlainButton onPress={next.onAddAlternate}>
              Add alternate route
            </PlainButton>
          </ButtonRow>
          {canFork ? null : (
            <p className="next-note">
              {`${MAX_ROUTE_CHOICES_PER_BREAK} choices is the most one break takes.`}
            </p>
          )}
        </>
      ) : null}
    </>
  );
}

/** When he leaves, how fast he runs it and how long he holds at the end. */
function Timing({ next, path }: RoutePanelProps) {
  const timing = resolvePathTiming(path, next.owner);
  const set = (field: "delay" | "speed" | "hold", value: number) =>
    next.edit(
      (document) => setRouteTimingCommand(document, path.id, field, value),
      { coalesce: true },
    );
  return (
    <>
      <div className="next-well-row">
        <FollowedScrub
          fractionDigits={1}
          label="Delay"
          maxValue={8 * SECONDS_PER_BEAT}
          minValue={0}
          onChange={(seconds) => set("delay", seconds / SECONDS_PER_BEAT)}
          onEnd={next.endGesture}
          prefix="Delay"
          step={0.1}
          unit="s"
          value={Number((timing.delayMs / 1000).toFixed(1))}
        />
        <FollowedScrub
          fractionDigits={1}
          label="Hold"
          maxValue={8}
          minValue={0}
          onChange={(seconds) => set("hold", seconds)}
          onEnd={next.endGesture}
          prefix="Hold"
          step={0.1}
          unit="s"
          value={Number((timing.holdMs / 1000).toFixed(1))}
        />
      </div>
      <div className="next-slider-row">
        <span className="next-slider-label">Speed</span>
        <Slider
          formatOptions={{ maximumFractionDigits: 1 }}
          label="Speed"
          maxValue={SPEED.max}
          minValue={SPEED.min}
          onChange={(speed) => set("speed", speed)}
          onChangeEnd={next.endGesture}
          step={0.1}
          value={Math.min(
            SPEED.max,
            Math.max(SPEED.min, timing.speedMultiplier),
          )}
        />
        <output className="next-slider-value">
          {timing.speedMultiplier.toFixed(1)}×
        </output>
      </div>
    </>
  );
}

/** How it is drawn, and the other kinds of line it could be. */
function LineStyle({
  color,
  kinds,
  onKind,
  onStyle,
  path,
  shown,
}: RoutePanelProps & {
  readonly color: MovementPath["style"]["color"];
  readonly shown: Pick<MovementPath["style"], "line" | "ending">;
}) {
  const isRoute = path.kind === "route";
  // A man call is a zone line to the model, and Man to a Coach (issue #154).
  const kindName = (kind: (typeof kinds)[number]) =>
    kind === path.kind ? lineKindWord(path) : lineKindNames[kind];
  return (
    <>
      <div aria-label="Line" className="next-symbols" role="group">
        {lineStyleChoices.map((choice) => (
          <Button
            aria-label={choice.name}
            aria-pressed={shown.line === choice.line}
            className="next-symbol"
            key={choice.line}
            onPress={() => onStyle({ line: choice.line })}
          >
            <span aria-hidden="true">{choice.glyph}</span>
          </Button>
        ))}
      </div>
      <div
        aria-label={isRoute ? "Other endings" : "Ending"}
        className="next-calls"
        role="group"
      >
        {(isRoute ? otherEndings : endingChoices).map((choice) => (
          <Button
            aria-pressed={shown.ending === choice.ending}
            className="next-call next-ending"
            key={choice.ending}
            onPress={() => onStyle({ ending: choice.ending })}
          >
            <Icon name={ENDING_ICONS[choice.ending]} />
            {choice.name}
          </Button>
        ))}
      </div>
      <Swatches
        colors={routeColorChoices}
        label="Color"
        onPick={(picked) => onStyle({ color: picked })}
        value={color}
      />
      {kinds.length > 1 ? (
        <SegmentedControl
          label="Kind of line"
          onChange={(name) => {
            const kind = kinds.find((each) => kindName(each) === name);
            if (kind) onKind(kind);
          }}
          options={kinds.map(kindName)}
          value={kindName(path.kind)}
        />
      ) : null}
    </>
  );
}

/**
 * A man in motion (ADR 0080): which motion it is, whether he is still moving
 * at the snap, and a note. Where he goes is dragged on the field.
 */
function MotionDetails(props: RoutePanelProps) {
  const { coaching, next, path, quickCalls } = props;
  const drawnAs = motionCallByKey(path.preset);
  return (
    <>
      {quickCalls ? (
        <>
          <span aria-hidden="true" className="next-field-label">
            Type of motion
          </span>
          <CallGrid
            calls={quickCalls.calls}
            label="Type of motion"
            onApply={quickCalls.onApply}
            running={new Set(drawnAs ? [drawnAs.key] : [])}
          />
        </>
      ) : null}
      <p className="next-note">
        {drawnAs
          ? `${drawnAs.about}. Drag its breaks on the field to adjust it.`
          : "Drawn by hand. Pick a type to redraw it, or drag its breaks on the field."}
      </p>
      <span aria-hidden="true" className="next-field-label">
        At the snap
      </span>
      <SegmentedControl
        label="At the snap"
        onChange={(value) =>
          next.onAtSnap(value === "Moving" ? "moving" : "set")
        }
        options={["Moving", "Set"]}
        value={motionAtSnap(path) === "moving" ? "Moving" : "Set"}
      />
      {/* Words written on it before a motion had a panel of its own still
          print on the field, so they stay in view to be cleared. */}
      {coaching.assignment === "" ? null : (
        <Words {...props} field="assignment" label="Assignment" prefix="Call" />
      )}
      <Words
        {...props}
        field="coachingNote"
        label="Coaching note"
        prefix="Note"
      />
    </>
  );
}
