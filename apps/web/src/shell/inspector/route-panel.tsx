/**
 * A line's panel in the new shell (W-000015), drawn from board 04 and from
 * boards 50 and 51 for its Motion and Block tabs. The Route tab holds the
 * line itself: its depth, what it ends in, a choice, flip and straighten,
 * then rows that fold for the read, the note, its timing and how it is drawn
 * (ADR 0106). The Motion and Block tabs hold what the same man does before
 * the snap and whom he blocks, so a Coach shaping a route can give him both
 * without going back to his own panel.
 */
import {
  isLineman,
  isQuarterback,
  lineKindNames,
  lineKindWord,
  motionAtSnap,
  motionCalls,
  resolvePathTiming,
  routePresetNames,
  type MovementPath,
  type Player,
} from "@chalk/domain";
import {
  canAddRouteChoice,
  MAX_ROUTE_CHOICES_PER_BREAK,
  applyLinePresetCommand,
  applyMotionCallCommand,
  buildDeleteCommand,
  ROUTE_COACHING_LIMITS,
  setMotionAtSnapCommand,
  setRouteTimingCommand,
} from "@chalk/editor";
import { useState, type ReactNode } from "react";
import { Button } from "react-aria-components";

import {
  endingChoices,
  lineStyleChoices,
  quickBackBlockCalls,
  routeColorChoices,
} from "../../components/inspector-choices";
import type { RoutePanelProps } from "../chrome";
import { AddRow, ScrubNumber, SegmentedControl } from "../kit/controls";
import { Icon, type IconName } from "../kit/icons";
import { Slider } from "../kit/slider";
import { lineDepth, setLineDepthCommand, toHalfYard } from "./panel-edits";
import {
  ActionRow,
  ButtonRow,
  CallGrid,
  NextPanel,
  OptionalSegments,
  PanelHead,
  PlainButton,
  Section,
  Swatches,
  TextWell,
} from "./panel-parts";

type Tab = "Route" | "Motion" | "Block";
const TABS: readonly Tab[] = ["Route", "Motion", "Block"];

/** A delay is kept in beats of 400 ms; the well says it in seconds. */
const SECONDS_PER_BEAT = 0.4;
/** The slowest and fastest a man runs his line, against his own pace. */
const SPEED = { min: 0.5, max: 2 } as const;

type Ending = MovementPath["style"]["ending"];

/** What a drawn route ends in on a coach's card, which the panel shows first. */
const ROUTE_ENDINGS: readonly { ending: Ending; icon: IconName }[] = [
  { ending: "arrow", icon: "endArrow" },
  { ending: "dot", icon: "endDot" },
  { ending: "bar", icon: "endStop" },
];
const otherEndings = endingChoices.filter(({ ending }) =>
  ROUTE_ENDINGS.every((each) => each.ending !== ending),
);

/**
 * The timing a Coach gave a line, for its folded row. A line that still runs
 * on the timing its kind has says nothing.
 */
function timingWords(path: MovementPath, owner: Player | undefined): string {
  const { timing, ...untimed } = path;
  if (timing === undefined) return "";
  const now = resolvePathTiming(path, owner);
  const own = resolvePathTiming(untimed, owner);
  const seconds = (ms: number) => `${Number((ms / 1000).toFixed(1))} s`;
  return [
    now.delayMs !== own.delayMs && `${seconds(now.delayMs)} delay`,
    now.speedMultiplier !== own.speedMultiplier &&
      `${now.speedMultiplier.toFixed(1)}×`,
    now.holdMs !== own.holdMs && `${seconds(now.holdMs)} hold`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function RoutePanel(props: RoutePanelProps) {
  const { path, next } = props;
  const owner = next.owner;
  // A receiver or back runs, moves and blocks, so his line's panel has a
  // tab for each. A lineman, the quarterback or a defender has one kind.
  const runner =
    owner !== undefined &&
    owner.unit !== "defense" &&
    !isLineman(owner) &&
    !isQuarterback(next.document, owner);
  const own: Tab | undefined =
    path.kind === "route"
      ? "Route"
      : path.kind === "block"
        ? "Block"
        : undefined;
  const tabbed = runner && own !== undefined;
  const [picked, setPicked] = useState<{ readonly pathId: string; tab: Tab }>();
  const tab: Tab | undefined = tabbed
    ? picked?.pathId === path.id
      ? picked.tab
      : own
    : undefined;
  const presetName = routePresetNames.find(
    ({ key }) => key === path.preset,
  )?.name;
  const scope =
    props.segmentIndex !== undefined
      ? `Segment ${props.segmentIndex}`
      : props.branchIndex !== undefined
        ? `Branch ${props.branchIndex + 1}`
        : undefined;
  const title = [
    props.ownerLetter,
    presetName ?? props.lineTitle ?? lineKindWord(path),
    scope,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <NextPanel label={`${title} panel`}>
      <Section label="Line">
        <PanelHead
          backLabel={props.backLabel}
          name={title}
          onBack={props.onDeselect}
        />
        {tabbed && tab ? (
          <SegmentedControl
            label="Line tabs"
            onChange={(value) =>
              setPicked({ pathId: path.id, tab: value as Tab })
            }
            options={TABS}
            value={tab}
          />
        ) : null}
      </Section>
      {!tabbed || tab === own ? (
        <LineDetails {...props} />
      ) : tab === "Motion" ? (
        <MotionTab {...props} />
      ) : tab === "Block" ? (
        <BlockTab {...props} />
      ) : (
        <RouteTab {...props} />
      )}
    </NextPanel>
  );
}

/** The line picked out: board 04's Route tab. */
function LineDetails(props: RoutePanelProps) {
  const {
    branchIndex,
    coaching,
    forks = true,
    kinds,
    next,
    nodeIndex,
    onAddChoice,
    onCoaching,
    onCoachingCommitted,
    onFlip,
    onKind,
    onRemoveChoice,
    onStraighten,
    onStyle,
    onToggle,
    open,
    path,
    quickCalls,
    segmentIndex,
  } = props;
  const timing = resolvePathTiming(path, next.owner);
  const lastNode = path.points.length - 1;
  const forkAt = Math.max(0, Math.min(lastNode, nodeIndex ?? lastNode));
  const line =
    branchIndex === undefined
      ? path.points
      : (path.branches[branchIndex]?.points ?? path.points);
  const style =
    branchIndex === undefined
      ? path.style
      : (path.branches[branchIndex]?.style ?? path.style);
  const shownLine =
    segmentIndex !== undefined
      ? (line[segmentIndex]?.segmentStyle?.line ?? style.line)
      : style.line;
  const shownEnding =
    segmentIndex !== undefined
      ? (line[segmentIndex]?.segmentStyle?.ending ?? style.ending)
      : style.ending;
  const isRoute = path.kind === "route";
  const forkable = isRoute && forks;
  const showRead = isRoute || coaching.readOrder !== "";
  const showConversion = isRoute || coaching.conversion !== "";
  const bent = line.some(({ control }) => control !== undefined);
  const depth = toHalfYard(lineDepth(path));
  const reads = ["1", "2", "3", "4"];
  if (coaching.readOrder !== "" && !reads.includes(coaching.readOrder)) {
    reads.push(coaching.readOrder);
  }
  const fold = (id: string, openFirst = false) => {
    const key = openFirst ? `${id}-closed` : id;
    return {
      isExpanded: openFirst ? !open[key] : (open[key] ?? false),
      onExpandedChange: () => onToggle(key),
    };
  };
  // A man call is a zone line to the model, and Man to a Coach (issue #154).
  const kindName = (kind: (typeof kinds)[number]) =>
    kind === path.kind ? lineKindWord(path) : lineKindNames[kind];
  const timingEdit = (field: "delay" | "speed" | "hold", value: number) =>
    next.edit(
      (document) => setRouteTimingCommand(document, path.id, field, value),
      { coalesce: true },
    );

  return (
    <>
      <Section label={isRoute ? "Depth and ending" : "Depth"}>
        <div className="next-well-row" onBlur={next.endGesture}>
          <Scrub onEnd={next.endGesture}>
            <ScrubNumber
              fractionDigits={1}
              label="Depth"
              maxValue={40}
              minValue={0.5}
              onChange={(yards) =>
                next.edit(
                  (document) => setLineDepthCommand(document, path.id, yards),
                  { coalesce: true },
                )
              }
              prefix="Depth"
              step={0.5}
              unit="yd"
              value={depth}
            />
          </Scrub>
        </div>
        {isRoute ? (
          <div aria-label="Ending" className="next-calls" role="group">
            {ROUTE_ENDINGS.map(({ ending, icon }) => (
              <Button
                aria-pressed={shownEnding === ending}
                className="next-call next-ending"
                key={ending}
                onPress={() => onStyle({ ending })}
              >
                <Icon name={icon} />
                {endingChoices.find((each) => each.ending === ending)?.name}
              </Button>
            ))}
          </div>
        ) : null}
        {forkable ? (
          <ActionRow
            isDisabled={!canAddRouteChoice(path, forkAt)}
            onPress={onAddChoice}
          >
            {canAddRouteChoice(path, forkAt)
              ? "Add choice branch"
              : `${MAX_ROUTE_CHOICES_PER_BREAK} choices is the most one break takes`}
          </ActionRow>
        ) : null}
        <ButtonRow>
          <PlainButton onPress={onFlip}>Flip</PlainButton>
          <PlainButton isDisabled={!bent} onPress={onStraighten}>
            Straighten
          </PlainButton>
        </ButtonRow>
        {branchIndex === undefined ? null : (
          <PlainButton onPress={onRemoveChoice} tone="danger">
            Remove this choice
          </PlainButton>
        )}
      </Section>
      {showRead || showConversion ? (
        <AddRow {...fold("next-route-read", true)} title="Read progression">
          {showRead ? (
            <OptionalSegments
              label="Read"
              onChange={(value) => {
                onCoaching("readOrder", value ?? "");
                onCoachingCommitted("readOrder");
              }}
              options={reads.map((read) => ({ id: read, name: `#${read}` }))}
              value={coaching.readOrder === "" ? undefined : coaching.readOrder}
            />
          ) : null}
          {showConversion ? (
            <div className="next-well-row">
              <TextWell
                label="Conversion"
                maxLength={ROUTE_COACHING_LIMITS.conversion}
                onChange={(value) => onCoaching("conversion", value)}
                onCommit={() => onCoachingCommitted("conversion")}
                placeholder="vs man / vs zone"
                prefix="Cue"
                value={coaching.conversion}
              />
            </div>
          ) : null}
        </AddRow>
      ) : null}
      <AddRow {...fold("next-route-note")} title="Coaching note">
        <div className="next-well-row">
          <TextWell
            label="Assignment"
            maxLength={ROUTE_COACHING_LIMITS.assignment}
            onChange={(value) => onCoaching("assignment", value)}
            onCommit={() => onCoachingCommitted("assignment")}
            placeholder="STICK"
            prefix="Call"
            value={coaching.assignment}
          />
        </div>
        <div className="next-well-row">
          <TextWell
            label="Coaching note"
            maxLength={ROUTE_COACHING_LIMITS.coachingNote}
            onChange={(value) => onCoaching("coachingNote", value)}
            onCommit={() => onCoachingCommitted("coachingNote")}
            prefix="Note"
            value={coaching.coachingNote}
          />
        </div>
      </AddRow>
      <AddRow
        {...fold("next-route-timing")}
        summary={timingWords(path, next.owner)}
        title="Timing"
      >
        <div className="next-well-row" onBlur={next.endGesture}>
          <Scrub onEnd={next.endGesture}>
            <ScrubNumber
              fractionDigits={1}
              label="Delay"
              maxValue={8 * SECONDS_PER_BEAT}
              minValue={0}
              onChange={(seconds) =>
                timingEdit("delay", seconds / SECONDS_PER_BEAT)
              }
              prefix="Delay"
              step={0.1}
              unit="s"
              value={Number((timing.delayMs / 1000).toFixed(1))}
            />
          </Scrub>
          <Scrub onEnd={next.endGesture}>
            <ScrubNumber
              fractionDigits={1}
              label="Hold"
              maxValue={8}
              minValue={0}
              onChange={(seconds) => timingEdit("hold", seconds)}
              prefix="Hold"
              step={0.1}
              unit="s"
              value={Number((timing.holdMs / 1000).toFixed(1))}
            />
          </Scrub>
        </div>
        <div className="next-slider-row">
          <span className="next-slider-label">Speed</span>
          <Slider
            formatOptions={{ maximumFractionDigits: 1 }}
            label="Speed"
            maxValue={SPEED.max}
            minValue={SPEED.min}
            onChange={(speed) => timingEdit("speed", speed)}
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
      </AddRow>
      <AddRow {...fold("next-route-style")} title="Line style and ending">
        <div aria-label="Line" className="next-symbols" role="group">
          {lineStyleChoices.map((choice) => (
            <Button
              aria-label={choice.name}
              aria-pressed={shownLine === choice.line}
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
              aria-pressed={shownEnding === choice.ending}
              className="next-call"
              key={choice.ending}
              onPress={() => onStyle({ ending: choice.ending })}
            >
              {choice.name}
            </Button>
          ))}
        </div>
        <Swatches
          colors={routeColorChoices}
          label="Color"
          onPick={(color) => onStyle({ color })}
          value={style.color}
        />
      </AddRow>
      {quickCalls && branchIndex === undefined
        ? quickCalls.groups.map((group) => (
            <AddRow
              {...fold(`next-route-calls-${group.heading}`)}
              key={group.heading}
              title={group.heading}
            >
              <CallGrid
                calls={group.calls}
                label={group.heading}
                onApply={quickCalls.onApply}
                running={
                  new Set(path.preset === undefined ? [] : [path.preset])
                }
              />
            </AddRow>
          ))
        : null}
      {kinds.length > 1 ? (
        <AddRow {...fold("next-route-kind")} title="Kind of line">
          <SegmentedControl
            label="Kind of line"
            onChange={(name) => {
              const kind = kinds.find((each) => kindName(each) === name);
              if (kind) onKind(kind);
            }}
            options={kinds.map(kindName)}
            value={kindName(path.kind)}
          />
        </AddRow>
      ) : null}
    </>
  );
}

/** A scrub well that says when a drag or a run of keys on it ends. */
function Scrub({
  children,
  onEnd,
}: {
  readonly children: ReactNode;
  readonly onEnd: () => void;
}) {
  return (
    <div className="next-scrub" onKeyUp={onEnd} onPointerUp={onEnd}>
      {children}
    </div>
  );
}

/** His lines of one kind, each opening its own panel. */
function Lines({
  lines,
  onSelectLine,
}: {
  readonly lines: RoutePanelProps["next"]["lines"];
  readonly onSelectLine: (pathId: string) => void;
}) {
  return (
    <ul className="next-lines">
      {lines.map((line) => (
        <li className="next-line" key={line.id}>
          <Button
            aria-label={`Edit ${line.name}`}
            className="next-line-open"
            onPress={() => onSelectLine(line.id)}
          >
            {line.name}
          </Button>
        </li>
      ))}
    </ul>
  );
}

/** Board 50: what he does before the snap. */
function MotionTab({ next }: RoutePanelProps) {
  const owner = next.owner;
  if (!owner) return null;
  const motions = next.lines.filter(({ kind }) => kind === "motion");
  const motion = next.document.paths.find(({ id }) => id === motions[0]?.id);
  const add = (key: string) =>
    next.edit((document, createId) =>
      applyMotionCallCommand(document, owner.id, key, () => createId("path")),
    );
  if (!motion) {
    return (
      <Section aside="None yet" title="Motion">
        <p className="next-note">
          He is set at the snap. Give him a motion, or draw one from his stance.
        </p>
        <CallGrid
          calls={motionCalls}
          label="Add a pre-snap motion"
          onApply={add}
          running={new Set()}
        />
        <ActionRow keys="M" onPress={() => next.onDraw("motion")}>
          Draw motion
        </ActionRow>
      </Section>
    );
  }
  return (
    <>
      <Section title="Motion">
        <Lines lines={motions} onSelectLine={next.onSelectLine} />
        <SegmentedControl
          label="At the snap"
          onChange={(value) =>
            next.edit((document) =>
              setMotionAtSnapCommand(
                document,
                motion.id,
                value === "Moving" ? "moving" : "set",
              ),
            )
          }
          options={["Moving", "Set"]}
          value={motionAtSnap(motion) === "moving" ? "Moving" : "Set"}
        />
      </Section>
      <Section title="Motion type">
        <CallGrid
          calls={motionCalls}
          label="Motion type"
          onApply={add}
          running={new Set(motion.preset === undefined ? [] : [motion.preset])}
        />
        <PlainButton
          onPress={() =>
            next.edit((document) =>
              buildDeleteCommand(document, [{ kind: "path", id: motion.id }]),
            )
          }
          tone="danger"
        >
          Take the motion off him
        </PlainButton>
      </Section>
    </>
  );
}

/** Board 51: whom he blocks, beside his route. */
function BlockTab({ next }: RoutePanelProps) {
  const owner = next.owner;
  if (!owner) return null;
  const blocks = next.lines.filter(({ kind }) => kind === "block");
  const running = new Set(
    next.document.paths.flatMap(({ playerId, kind, preset }) =>
      playerId === owner.id && kind === "block" && preset !== undefined
        ? [preset]
        : [],
    ),
  );
  return (
    <>
      <Section aside={blocks.length > 0 ? undefined : "None yet"} title="Block">
        {blocks.length > 0 ? (
          <Lines lines={blocks} onSelectLine={next.onSelectLine} />
        ) : (
          <p className="next-note">
            A block sits beside his route rather than replacing it.
          </p>
        )}
        <ActionRow keys="B" onPress={() => next.onDraw("block")}>
          Draw block
        </ActionRow>
      </Section>
      <Section title="Quick blocks">
        <CallGrid
          calls={quickBackBlockCalls}
          label="Quick blocks"
          onApply={(key) =>
            next.edit((document, createId) =>
              applyLinePresetCommand(document, [owner.id], key, createId),
            )
          }
          running={running}
        />
      </Section>
    </>
  );
}

/** His route, from his block's panel. */
function RouteTab({ next }: RoutePanelProps) {
  const routes = next.lines.filter(({ kind }) => kind === "route");
  return (
    <Section aside={routes.length > 0 ? undefined : "None yet"} title="Route">
      {routes.length > 0 ? (
        <Lines lines={routes} onSelectLine={next.onSelectLine} />
      ) : (
        <p className="next-note">No route yet.</p>
      )}
      <ActionRow keys="R" onPress={() => next.onDraw("route")}>
        Draw route
      </ActionRow>
    </Section>
  );
}
