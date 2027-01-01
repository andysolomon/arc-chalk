/**
 * A man's panel (ADR 0108): his letter and what he plays, then his choices as
 * the picture a Coach would draw. A receiver has the route tree, a man who
 * blocks has the blocks, and a defender has the zones and the gaps. What he
 * runs is lit in it. While a line is drawn from him the panel shows that line
 * and nothing else. The three dots hold how he looks, and what is done to him
 * once in a while. Every edit goes through the panel's `edit`, so each is one
 * undo.
 */
import {
  ballPosition,
  handednessOf,
  isLineman,
  isManLine,
  motionCalls,
  routePresetNames,
  snapSpotOf,
  type Player,
} from "@chalk/domain";
import {
  buildDeleteCommand,
  defensiveAdjustmentTargets,
  setRouteReadCommand,
  type FieldDrawingKind,
} from "@chalk/editor";
import { useEffect, useState } from "react";
import { Button } from "react-aria-components";

import {
  playerFillChoices,
  playerSymbolChoices,
  quarterbackPassCalls,
  quarterbackRunCalls,
  routeColorChoices,
} from "../../components/inspector-choices";
import { bestMatchName, coverageNote } from "../../components/cover-words";
import { drawChoicesFor } from "../../components/tool-labels";
import type { PlayerPanelProps } from "../chrome";
import { AddRow, SegmentedControl } from "../kit/controls";
import { Icon } from "../kit/icons";
import { BlockTiles, LineCallTiles } from "./block-tiles";
import { UnitCalls } from "./idle-panel";
import { Reads, ShowBlitz, Technique } from "./defense-adjustments";
import { readWords, techniqueWords } from "./defense-words";
import { DefenderMap } from "./defender-map";
import { LiveProfile } from "./line-profile";
import {
  leastDepth,
  lineDepth,
  manDepth,
  mirrorMenCommand,
  resetManCommand,
  setLineDepthCommand,
  setMenDepthCommand,
  shadeWords,
  toHalfYard,
} from "./panel-edits";
import {
  ActionRow,
  ButtonRow,
  CallGrid,
  FollowedScrub,
  More,
  MoreActs,
  NextMan,
  NextPanel,
  PanelHead,
  PickedActs,
  PlainButton,
  ReadOrder,
  ReadWell,
  Section,
  SettledScrub,
  Swatches,
  TextWell,
} from "./panel-parts";
import { RouteTree } from "./route-tree";

/** What a man on offense can be given, one at a time. */
type Job = "route" | "block" | "motion";

/** The name each job has on its tab. A quarterback's route is his call. */
const jobName = (job: Job, isQuarterback: boolean): string =>
  job === "block"
    ? "Block"
    : job === "motion"
      ? "Motion"
      : isQuarterback
        ? "Call"
        : "Route";

const nameOf = ({ mark, player }: PlayerPanelProps): string =>
  mark ?? player.label.trim();

export function PlayerPanel(props: PlayerPanelProps) {
  const { backLabel, next, onDeselect, player, role } = props;
  const letter = nameOf(props);
  const isDrawing = next.drawing !== undefined;
  // He opens on what he has, settled as he is picked: taking his block off
  // does not move the Coach to the route tree.
  const opensOn: Job = props.lines.some(({ kind }) => kind === "route")
    ? "route"
    : isLineman(player) || props.lines.some(({ kind }) => kind === "block")
      ? "block"
      : "route";
  const [given, setGiven] = useState<{
    readonly playerId: string;
    readonly job: Job;
  }>({ playerId: player.id, job: opensOn });
  if (given.playerId !== player.id) {
    setGiven({ playerId: player.id, job: opensOn });
  }
  return (
    <NextPanel
      foot={
        next.step && !isDrawing ? (
          <NextMan onStep={next.onStep} step={next.step} />
        ) : undefined
      }
      head={
        <PanelHead
          backLabel={backLabel}
          letter={letter}
          name={role || "Player"}
          onBack={isDrawing ? undefined : onDeselect}
          unit={player.unit}
        >
          {isDrawing ? null : <ManDots {...props} />}
        </PanelHead>
      }
      label={`${letter || "Player"} panel`}
      of={player.id}
    >
      {isDrawing ? (
        <LiveProfile document={next.document} live={next.live} owner={player} />
      ) : player.unit === "defense" ? (
        <Defender {...props} />
      ) : (
        <Offense
          {...props}
          job={given.job}
          onJob={(job) => setGiven({ playerId: player.id, job })}
        />
      )}
    </NextPanel>
  );
}

/** What is done to a man once in a while, behind the three dots. */
function ManDots(props: PlayerPanelProps) {
  const {
    lines,
    next,
    onAppearance,
    onFlip,
    onText,
    onTextCommitted,
    player,
    quarterback,
    role,
    text,
  } = props;
  const isDefender = player.unit === "defense";
  const ids = [player.id];
  const flipLabel =
    isDefender || quarterback
      ? "Flip his assignments"
      : isLineman(player)
        ? "Flip his block"
        : "Flip his routes";
  return (
    <More name={nameOf(props) || role || "this player"}>
      {(close) => (
        <>
          <div className="next-well-row">
            <TextWell
              label="Letter"
              narrow={isDefender}
              onChange={(value) => onText("label", value)}
              onCommit={() => onTextCommitted("label")}
              onEnter={close}
              placeholder="X"
              prefix="Letter"
              value={text.label}
            />
            {/* A coach writes a man's job under him, so on offense the Tag
                is the first field of the panel. A defender's is here. */}
            {isDefender ? <TagWell {...props} /> : null}
          </div>
          <Appearance onAppearance={onAppearance} player={player} />
          <MoreActs>
            <ActionRow
              isDisabled={lines.length === 0}
              onPress={() => {
                close();
                onFlip();
              }}
            >
              {flipLabel}
            </ActionRow>
            <ActionRow
              onPress={() => {
                close();
                next.edit((document) => mirrorMenCommand(document, ids));
              }}
            >
              Mirror him across the ball
            </ActionRow>
            <ActionRow
              onPress={() => {
                close();
                next.edit((document) => resetManCommand(document, player.id));
              }}
            >
              Put him back on his spot
            </ActionRow>
            <ActionRow
              isDisabled={lines.length === 0}
              onPress={() => {
                close();
                next.edit((document) =>
                  buildDeleteCommand(document, [
                    { kind: "player", id: player.id },
                  ]),
                );
              }}
            >
              Clear his lines
            </ActionRow>
          </MoreActs>
          <PickedActs close={close} picked={next.picked} />
        </>
      )}
    </More>
  );
}

function TagWell({
  onText,
  onTextCommitted,
  player,
  quarterback,
  text,
}: PlayerPanelProps) {
  return (
    <TextWell
      label="Tag under"
      onChange={(value) => onText("sublabel", value)}
      onCommit={() => onTextCommitted("sublabel")}
      placeholder={
        player.unit !== "defense" && isLineman(player)
          ? "REACH, PULL…"
          : quarterback
            ? "BOOT, READ…"
            : "FLAT, STICK…"
      }
      prefix="Tag"
      value={text.sublabel}
    />
  );
}

/** Starts a line by hand from his stance, with its key. */
function DrawRow({
  isDisabled = false,
  kind,
  onDraw,
  player,
}: Pick<PlayerPanelProps, "onDraw" | "player"> & {
  readonly isDisabled?: boolean;
  readonly kind: FieldDrawingKind;
}) {
  const shortcut = drawChoicesFor(player).find(
    (choice) => choice.kind === kind,
  )?.shortcut;
  // A line drawn from a defender to the ball is his blitz, not a block.
  const line = kind === "block" && player.unit === "defense" ? "blitz" : kind;
  return (
    <ActionRow
      isDisabled={isDisabled}
      onPress={() => onDraw(kind)}
      {...(shortcut ? { keys: shortcut } : {})}
    >
      {`Draw ${line}`}
    </ActionRow>
  );
}

/** A man on offense: his Tag, then a route, a block or a motion to give him. */
function Offense(
  props: PlayerPanelProps & {
    readonly job: Job;
    readonly onJob: (job: Job) => void;
  },
) {
  const { job, lines, next, onAddAlternate, onJob, player, quarterback } =
    props;
  const isOnLine = isLineman(player);
  const routes = next.document.paths.filter(
    ({ kind, playerId }) => kind === "route" && playerId === player.id,
  );
  const jobs: readonly Job[] = ["route", "block", "motion"];
  const motions = lines.filter(({ kind }) => kind === "motion");
  const others = lines.filter(({ kind }) => kind !== "motion");
  const only = routes.length === 1 ? routes[0] : undefined;
  return (
    <>
      <TagWell {...props} />
      {isOnLine ? (
        <LinemanBlocks {...props} />
      ) : (
        <>
          <SegmentedControl
            label="Give him"
            onChange={(name) => {
              const picked = jobs.find(
                (each) => jobName(each, quarterback) === name,
              );
              if (picked) onJob(picked);
            }}
            options={jobs.map((each) => jobName(each, quarterback))}
            value={jobName(job, quarterback)}
          />
          {job === "route" ? (
            <Routes {...props} routes={routes} />
          ) : job === "block" ? (
            <Blocks {...props} />
          ) : (
            <Motions {...props} />
          )}
        </>
      )}
      <LineList {...props} lines={[...motions, ...others]} />
      {!isOnLine && !quarterback && job === "route" && routes.length > 0 ? (
        <ButtonRow>
          {only ? (
            <PlainButton onPress={() => next.onAddChoice(only.id)}>
              Add choice branch
            </PlainButton>
          ) : null}
          <PlainButton onPress={onAddAlternate}>
            Add alternate route
          </PlainButton>
        </ButtonRow>
      ) : null}
    </>
  );
}

function Routes({
  activePresets,
  next,
  onDraw,
  onQuickCall,
  player,
  quarterback,
  routes,
}: PlayerPanelProps & {
  readonly routes: PlayerPanelProps["next"]["document"]["paths"];
}) {
  const route = routes.length === 1 ? routes[0] : undefined;
  const call = (key: string) => onQuickCall(key, "route");
  if (quarterback) {
    return (
      <>
        <span aria-hidden="true" className="next-field-label">
          Pass
        </span>
        <CallGrid
          calls={quarterbackPassCalls}
          label="Quick pass calls"
          onApply={call}
          running={activePresets}
        />
        <span aria-hidden="true" className="next-field-label">
          Run
        </span>
        <CallGrid
          calls={quarterbackRunCalls}
          label="Quick run calls"
          onApply={call}
          running={activePresets}
        />
        {/* He is given one call: a route drawn by hand would be a second one
            beside it (ADR 0086). */}
        <DrawRow
          isDisabled={routes.length > 0}
          kind="route"
          onDraw={onDraw}
          player={player}
        />
      </>
    );
  }
  return (
    <>
      <RouteTree
        calls={routePresetNames}
        onApply={call}
        // The tree turns with him, the way the route it gives him will.
        outward={handednessOf(snapSpotOf(next.document, player.id)).outward}
        running={activePresets}
      />
      <DrawRow kind="route" onDraw={onDraw} player={player} />
      {route ? (
        <div className="next-well-row">
          {lineDepth(route) - route.points[0]!.depthYards > 0.01 ? (
            <FollowedScrub
              fractionDigits={1}
              label="Depth"
              maxValue={40}
              minValue={leastDepth(route)}
              onChange={(yards) =>
                next.edit(
                  (document) => setLineDepthCommand(document, route.id, yards),
                  { coalesce: true },
                )
              }
              onEnd={next.endGesture}
              prefix="Depth"
              step={0.5}
              unit="yd"
              value={toHalfYard(lineDepth(route))}
            />
          ) : null}
          <ReadOrder
            onChange={(read) =>
              next.edit((document) =>
                setRouteReadCommand(
                  document,
                  route.id,
                  read === "" ? undefined : Number(read),
                ),
              )
            }
            value={route.readOrder === undefined ? "" : `${route.readOrder}`}
          />
        </div>
      ) : null}
    </>
  );
}

function Blocks({
  activePresets,
  next,
  onDraw,
  onQuickCall,
  player,
  quarterback,
}: PlayerPanelProps) {
  return (
    <>
      {quarterback ? null : (
        <BlockTiles
          document={next.document}
          onApply={(key) => onQuickCall(key, "line")}
          player={player}
          running={activePresets}
        />
      )}
      <DrawRow kind="block" onDraw={onDraw} player={player} />
    </>
  );
}

function Motions({
  activePresets,
  onAddMotion,
  onDraw,
  player,
  quarterback,
}: PlayerPanelProps) {
  return (
    <>
      {quarterback ? null : (
        <CallGrid
          calls={motionCalls}
          label="Add a pre-snap motion"
          onApply={onAddMotion}
          running={activePresets}
        />
      )}
      <DrawRow kind="motion" onDraw={onDraw} player={player} />
    </>
  );
}

/** A lineman's block, or the same call for the whole line. */
function LinemanBlocks(props: PlayerPanelProps) {
  const { line } = props.next;
  const everyone = line.men === 5 ? "All five" : `All ${line.men}`;
  const [isForAll, setForAll] = useState(false);
  return (
    <>
      {line.men > 1 ? (
        <SegmentedControl
          label="Who blocks"
          onChange={(name) => setForAll(name === everyone)}
          options={["Just him", everyone]}
          value={isForAll ? everyone : "Just him"}
        />
      ) : null}
      {isForAll ? (
        <>
          <LineCallTiles calls={line.calls} onCall={line.onCall} />
          <UnitCalls calls={[line.protection]} />
        </>
      ) : (
        <Blocks {...props} />
      )}
    </>
  );
}

/** A defender: his calls on a map, where he stands, and how he plays it. */
function Defender(props: PlayerPanelProps) {
  const {
    activePresets,
    assignmentCalls,
    coverage,
    next,
    onCover,
    onDraw,
    onPickCover,
    onQuickCall,
    otherAssignmentCalls,
    pickingCover,
    player,
  } = props;
  const [opened, setOpened] = useState<ReadonlySet<"technique" | "reads">>(
    new Set(),
  );
  const fold = (row: "technique" | "reads") => ({
    isExpanded: opened.has(row),
    onExpandedChange: (isExpanded: boolean) => {
      const now = new Set(opened);
      if (isExpanded) now.add(row);
      else now.delete(row);
      setOpened(now);
    },
  });
  const ids = [player.id];
  // Which of the controls his position has: nobody's, for the offense.
  const targets = defensiveAdjustmentTargets(next.document, ids);
  const ball = ballPosition(next.document).lateralYards;
  // A man line drawn by hand has no call of its own, and he still has a man.
  const hasMan = next.document.paths.some(
    (path) => path.playerId === player.id && isManLine(path),
  );
  const running = hasMan ? new Set([...activePresets, "man"]) : activePresets;
  return (
    <>
      <DefenderMap
        calls={[...assignmentCalls, ...otherAssignmentCalls]}
        onApply={(key) => onQuickCall(key, "line")}
        running={running}
        side={player.position.lateralYards < ball ? "left" : "right"}
      />
      {coverage ? (
        <>
          <label className="next-select">
            <span className="next-well-prefix">Covers</span>
            <select
              aria-label="Covers"
              disabled={coverage.receivers.length === 0}
              onChange={(event) => onCover(event.target.value || undefined)}
              value={coverage.chosen ? (coverage.receiverId ?? "") : ""}
            >
              <option value="">{bestMatchName(coverage)}</option>
              {coverage.receivers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <ActionRow isSelected={pickingCover} onPress={onPickCover}>
            Pick on field
          </ActionRow>
          <p className="next-note" data-coverage-scheme={coverage.scheme?.name}>
            {coverageNote(coverage)}
          </p>
        </>
      ) : null}
      <ButtonRow>
        {drawChoicesFor(player).map(({ kind }) => (
          <DrawRow key={kind} kind={kind} onDraw={onDraw} player={player} />
        ))}
      </ButtonRow>
      <div className="next-well-row">
        <SettledScrub
          fractionDigits={1}
          label="Depth"
          maxValue={20}
          minValue={0}
          onCommit={(depth) =>
            next.edit((document) => setMenDepthCommand(document, ids, depth))
          }
          prefix="Depth"
          step={0.5}
          unit="yd"
          value={toHalfYard(manDepth(player))}
        />
        {targets.linebackers.length > 0 ? (
          <ShowBlitz adjust={next.adjust} men={targets.linebackers} />
        ) : (
          <ReadWell
            prefix="Shade"
            value={shadeWords(next.document, player, ball)}
          />
        )}
      </div>
      <LineList {...props} />
      {targets.coverage.length > 0 ? (
        <AddRow
          {...fold("technique")}
          summary={techniqueWords(targets.coverage) || "None set"}
          title="Technique"
        >
          <Technique adjust={next.adjust} men={targets.coverage} />
        </AddRow>
      ) : null}
      <AddRow
        {...fold("reads")}
        summary={readWords(next.document, player) || "None set"}
        title="Reads"
      >
        <Reads
          adjust={next.adjust}
          document={next.document}
          player={player}
          receivers={next.receivers}
        />
      </AddRow>
    </>
  );
}

/** His lines, each opening its own panel, with the way to take it off him. */
function LineList({
  lines,
  onHoverLine,
  onRemoveLine,
  onSelectLine,
}: Pick<
  PlayerPanelProps,
  "lines" | "onHoverLine" | "onRemoveLine" | "onSelectLine"
>) {
  if (lines.length === 0) return null;
  return (
    <Section label="Assignment">
      <ul className="next-lines">
        {lines.map((line) => (
          <LineItem
            key={line.id}
            line={line}
            onHoverLine={onHoverLine}
            onRemoveLine={onRemoveLine}
            onSelectLine={onSelectLine}
          />
        ))}
      </ul>
    </Section>
  );
}

/** One of his lines. A mouse over it lights the line on the field. */
function LineItem({
  line,
  onHoverLine,
  onRemoveLine,
  onSelectLine,
}: {
  readonly line: PlayerPanelProps["lines"][number];
  readonly onHoverLine: PlayerPanelProps["onHoverLine"];
  readonly onRemoveLine: (pathId: string) => void;
  readonly onSelectLine: (pathId: string) => void;
}) {
  // Opening the line or deleting it takes the row away under the pointer,
  // and no pointerleave follows, so the light goes out with the row.
  useEffect(() => () => onHoverLine(line.id, false), [line.id, onHoverLine]);
  // The call it was drawn as, such as "D gap" for a Blitz. "Alternate 1 ·
  // Curl" already says it.
  const call = line.presets.find(({ key }) => key === line.preset)?.name;
  return (
    <li
      className="next-line"
      onPointerEnter={(event) => {
        // A finger's tap is a choice, not a look.
        if (event.pointerType !== "touch") onHoverLine(line.id, true);
      }}
      onPointerLeave={() => onHoverLine(line.id, false)}
    >
      <Button
        aria-label={`Edit ${line.name}`}
        className="next-line-open"
        onPress={() => onSelectLine(line.id)}
      >
        <span className="next-line-name">{line.name}</span>
        {call && !line.name.includes(call) ? (
          <span className="next-line-call">{call}</span>
        ) : null}
        <span aria-hidden="true" className="next-line-go">
          <Icon name="next" />
        </span>
      </Button>
      <Button
        aria-label={`Delete ${line.name}`}
        className="next-line-remove"
        onPress={() => onRemoveLine(line.id)}
      >
        <Icon name="close" />
      </Button>
    </li>
  );
}

/** How he is drawn: his shape, his fill and his colour. */
function Appearance({
  player,
  onAppearance,
}: {
  readonly player: Player;
  readonly onAppearance: PlayerPanelProps["onAppearance"];
}) {
  return (
    <>
      <div aria-label="Shape" className="next-symbols" role="group">
        {playerSymbolChoices.map((choice) => (
          <Button
            aria-label={choice.name}
            aria-pressed={player.symbol === choice.symbol}
            className="next-symbol"
            key={choice.symbol}
            onPress={() => onAppearance({ symbol: choice.symbol })}
          >
            <span aria-hidden="true">{choice.glyph}</span>
          </Button>
        ))}
      </div>
      <span aria-hidden="true" className="next-field-label">
        Fill
      </span>
      <SegmentedControl
        label="Fill"
        onChange={(name) => {
          const fill = playerFillChoices.find((each) => each.name === name);
          if (fill) onAppearance({ fill: fill.fill });
        }}
        options={playerFillChoices.map(({ name }) => name)}
        value={
          playerFillChoices.find(({ fill }) => fill === player.fill)?.name ??
          "None"
        }
      />
      <span aria-hidden="true" className="next-field-label">
        Color
      </span>
      <Swatches
        colors={routeColorChoices}
        label="Color"
        onPick={(color) => onAppearance({ color })}
        value={player.color}
      />
    </>
  );
}
