/**
 * A man's panel in the new shell (W-000015). A man on offense opens on the
 * words under him and what he is asked to do now, then a row that folds for
 * each thing he can be given: a route, a motion or a block for a receiver or
 * back, a block for a lineman, one call for the quarterback. A row holds its
 * quick calls and the way to draw one. A defender's assignments are drawn from
 * board 27. The three dots at the head hold how he looks, and flipping, moving
 * or clearing him (ADR 0106). Every edit goes through the panel's `edit`, so
 * each is one undo.
 */
import {
  ballPosition,
  defensiveLineKinds,
  isLineman,
  isManLine,
  motionCalls,
  routePresetNames,
  type PlayDocument,
  type Player,
} from "@chalk/domain";
import {
  buildDeleteCommand,
  defensiveAdjustmentTargets,
  type FieldDrawingKind,
} from "@chalk/editor";
import { useEffect, useState } from "react";
import { Button } from "react-aria-components";

import {
  playerFillChoices,
  playerSymbolChoices,
  quarterbackPassCalls,
  quarterbackRunCalls,
  quickBackBlockCalls,
  quickBlockCalls,
  routeColorChoices,
} from "../../components/inspector-choices";
import { bestMatchName, coverageNote } from "../../components/cover-words";
import { drawChoicesFor } from "../../components/tool-labels";
import type { PlayerPanelProps } from "../chrome";
import { AddRow, SegmentedControl } from "../kit/controls";
import { Icon } from "../kit/icons";
import {
  manDepth,
  mirrorMenCommand,
  resetManCommand,
  setMenDepthCommand,
  shadeWords,
  toHalfYard,
} from "./panel-edits";
import { Reads, ShowBlitz, Technique } from "./defense-adjustments";
import { readWords, techniqueWords } from "./defense-words";
import {
  ActionRow,
  CallGrid,
  More,
  NextPanel,
  PanelHead,
  PlainButton,
  ReadWell,
  Section,
  SettledScrub,
  Swatches,
  TextWell,
} from "./panel-parts";

/** What a man on offense can be given, each under a row of its own. */
type Job = "route" | "motion" | "block";

/** A row of his panel that folds. */
type Row =
  Job | "cover" | "other-assignments" | "alignment" | "technique" | "reads";

/** A defender's Assign rows: what he is given by hand, or a man to cover. */
type DefenderJob = FieldDrawingKind | "man";

/**
 * The Assign rows that say what a defender has now: he drops, he comes, by a
 * blitz or by a game up front, or he has a man. A man with nothing lights
 * none. Where he goes when the play breaks down is not his job in the call.
 */
function defenderJobs(
  { paths }: PlayDocument,
  playerId: string,
): ReadonlySet<DefenderJob> {
  return new Set(
    paths
      .filter(
        (path) =>
          path.playerId === playerId &&
          defensiveLineKinds.has(path.kind) &&
          path.trigger !== "scramble",
      )
      .map((path) =>
        isManLine(path) ? "man" : path.kind === "zone" ? "zone" : "block",
      ),
  );
}

/** Calls in one line, for what a folded row holds. */
const namesOf = (calls: readonly { readonly name: string }[]): string =>
  calls.map(({ name }) => name).join(" · ");

export function PlayerPanel(props: PlayerPanelProps) {
  const {
    activePresets,
    assignmentCalls,
    backLabel,
    coverage,
    lines,
    mark,
    next,
    onAddAlternate,
    onAddMotion,
    onAppearance,
    onCover,
    onDeselect,
    onDraw,
    onFlip,
    onHoverLine,
    onPickCover,
    onQuickCall,
    onRemoveLine,
    onSelectLine,
    onText,
    onTextCommitted,
    otherAssignmentCalls,
    pickingCover,
    player,
    quarterback,
    role,
    text,
  } = props;
  const lineman = isLineman(player);
  const defense = player.unit === "defense";
  const runner = !defense && !lineman && !quarterback;
  const letter = mark ?? player.label.trim();
  const motions = lines.filter(({ kind }) => kind === "motion");
  const assigned = lines.filter(({ kind }) => kind !== "motion");
  const routes = lines.filter(({ kind }) => kind === "route");
  // The quarterback is given one call: a route drawn by hand would be a
  // second one beside it (ADR 0086).
  const hasCall = quarterback && routes.length > 0;
  // Which rows are open is settled as he is picked, so his panel opens the
  // same way however the last man's was left. A defender's rows are all folded
  // under his assignment. On offense the job rows are folded for a man with an
  // assignment on him, and the first of them is open for a man with none. His
  // first quick route then does not fold the grid under the Coach's pointer.
  // Taking his last assignment off him opens the row again.
  const working = defense || assigned.length > 0;
  const firstJob: Job = lineman ? "block" : "route";
  const rowsOnPick = (): ReadonlySet<Row> => new Set(working ? [] : [firstJob]);
  const [rows, setRows] = useState({
    playerId: player.id,
    working,
    open: rowsOnPick(),
  });
  if (rows.playerId !== player.id) {
    setRows({ playerId: player.id, working, open: rowsOnPick() });
  } else if (rows.working !== working) {
    setRows({
      ...rows,
      working,
      open: working ? rows.open : new Set([...rows.open, firstJob]),
    });
  }
  const fold = (row: Row) => ({
    isExpanded: rows.open.has(row),
    onExpandedChange: (isExpanded: boolean) => {
      const open = new Set(rows.open);
      if (isExpanded) open.add(row);
      else open.delete(row);
      setRows({ ...rows, open });
    },
  });
  const choices = drawChoicesFor(player);
  // What is in hand is lit until it is put down, then what he has.
  const lit: ReadonlySet<DefenderJob> = pickingCover
    ? new Set(["man"])
    : next.drawing
      ? new Set([next.drawing])
      : defenderJobs(next.document, player.id);
  const blockCalls = lineman ? quickBlockCalls : quickBackBlockCalls;
  const ids = [player.id];
  // Which of a defender's rows his position has: nobody's, for the offense.
  const targets = defensiveAdjustmentTargets(next.document, ids);
  // Folded, the other positions' calls say the one he runs from them, so a
  // corner sent through a gap still reads as sent; otherwise what is there.
  const otherRunning = otherAssignmentCalls.filter(({ key }) =>
    activePresets.has(key),
  );
  const otherSummary = namesOf(
    otherRunning.length > 0 ? otherRunning : otherAssignmentCalls.slice(0, 4),
  );
  const flipLabel =
    defense || quarterback
      ? "Flip his assignments"
      : lineman
        ? "Flip his block"
        : "Flip his routes";
  // A coach writes a man's job under him, so on offense the Tag is the first
  // field of his panel. A defender's Tag is beside his letter.
  const tagWell = (
    <TextWell
      label="Tag under"
      onChange={(value) => onText("sublabel", value)}
      onCommit={() => onTextCommitted("sublabel")}
      placeholder={
        lineman && !defense
          ? "REACH, PULL…"
          : quarterback
            ? "BOOT, READ…"
            : "FLAT, STICK…"
      }
      prefix="Tag"
      value={text.sublabel}
    />
  );
  const drawRow = (kind: Job) => (
    <ActionRow
      isDisabled={hasCall && kind === "route"}
      isSelected={next.drawing === kind}
      keys={choices.find((choice) => choice.kind === kind)?.shortcut ?? ""}
      onPress={() => onDraw(kind)}
    >
      {`Draw ${kind}`}
    </ActionRow>
  );

  return (
    <NextPanel label={`${letter || "Player"} panel`}>
      <Section label="Player">
        <PanelHead
          backLabel={backLabel}
          letter={letter}
          name={role || "Player"}
          onBack={onDeselect}
          unit={player.unit}
        >
          <More name={letter || role || "this player"}>
            {(close) => (
              <>
                <div className="next-well-row">
                  <TextWell
                    label="Letter"
                    narrow={defense}
                    onChange={(value) => onText("label", value)}
                    onCommit={() => onTextCommitted("label")}
                    onEnter={close}
                    placeholder="X"
                    prefix="Letter"
                    value={text.label}
                  />
                  {defense ? tagWell : null}
                </div>
                <Appearance onAppearance={onAppearance} player={player} />
                <div className="next-more-acts">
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
                      next.edit((document) =>
                        resetManCommand(document, player.id),
                      );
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
                </div>
              </>
            )}
          </More>
        </PanelHead>
        {defense ? null : <div className="next-well-row">{tagWell}</div>}
      </Section>
      {defense ? (
        <Section title="Assignment">
          {lines.length > 0 ? (
            <LineList
              lines={lines}
              onHoverLine={onHoverLine}
              onRemoveLine={onRemoveLine}
              onSelectLine={onSelectLine}
            />
          ) : null}
          <CallGrid
            calls={assignmentCalls}
            label="Quick assignments"
            onApply={(key) => onQuickCall(key, "line")}
            running={activePresets}
          />
          <div aria-label="Assign" className="next-assign-group" role="region">
            {choices.map((choice) => (
              <ActionRow
                isSelected={lit.has(choice.kind)}
                key={choice.kind}
                keys={choice.shortcut}
                onPress={() => onDraw(choice.kind)}
              >
                {choice.label}
              </ActionRow>
            ))}
            <ActionRow isSelected={lit.has("man")} onPress={onPickCover}>
              Man coverage
            </ActionRow>
          </div>
        </Section>
      ) : (
        <Section title="Assignment">
          {lines.length > 0 ? (
            <LineList
              lines={[...motions, ...assigned]}
              onHoverLine={onHoverLine}
              onRemoveLine={onRemoveLine}
              onSelectLine={onSelectLine}
            />
          ) : (
            <p className="next-note next-lines-empty">
              No {lineman ? "block" : quarterback ? "call" : "route"} yet. Pick
              one below, or draw one.
            </p>
          )}
        </Section>
      )}
      {runner ? (
        <AddRow
          {...fold("route")}
          summary={namesOf(routePresetNames.slice(0, 4))}
          title="Route"
        >
          <CallGrid
            calls={routePresetNames}
            label="Quick routes"
            onApply={(key) => onQuickCall(key, "route")}
            running={activePresets}
          />
          {drawRow("route")}
          {routes.length > 0 ? (
            <>
              <PlainButton onPress={onAddAlternate}>
                Add alternate route
              </PlainButton>
              <p className="next-note">
                An <strong>alternate</strong> starts over at his stance: a
                different call he could be asked to run, drawn dotted. A{" "}
                <strong>choice</strong> stays inside one stem — he runs it, then
                reads and forks. Open a line to add one.
              </p>
            </>
          ) : null}
        </AddRow>
      ) : null}
      {quarterback && !defense ? (
        <AddRow
          {...fold("route")}
          summary={namesOf(quarterbackPassCalls.slice(0, 3))}
          title="Call"
        >
          <span aria-hidden="true" className="next-field-label">
            Pass
          </span>
          <CallGrid
            calls={quarterbackPassCalls}
            label="Quick pass calls"
            onApply={(key) => onQuickCall(key, "route")}
            running={activePresets}
          />
          <span aria-hidden="true" className="next-field-label">
            Run
          </span>
          <CallGrid
            calls={quarterbackRunCalls}
            label="Quick run calls"
            onApply={(key) => onQuickCall(key, "route")}
            running={activePresets}
          />
          {drawRow("route")}
        </AddRow>
      ) : null}
      {defense || lineman ? null : (
        <AddRow
          {...fold("motion")}
          summary={runner ? namesOf(motionCalls.slice(0, 4)) : undefined}
          title="Motion"
        >
          {runner ? (
            <CallGrid
              calls={motionCalls}
              label="Add a pre-snap motion"
              onApply={onAddMotion}
              running={activePresets}
            />
          ) : null}
          {drawRow("motion")}
        </AddRow>
      )}
      {defense ? null : (
        <AddRow
          {...fold("block")}
          summary={quarterback ? undefined : namesOf(blockCalls.slice(0, 4))}
          title="Block"
        >
          {quarterback ? null : (
            <CallGrid
              calls={blockCalls}
              label="Quick blocks"
              onApply={(key) => onQuickCall(key, "line")}
              running={activePresets}
            />
          )}
          {drawRow("block")}
        </AddRow>
      )}
      {defense ? (
        <AddRow {...fold("cover")} title="Picking his man">
          {coverage ? (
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
          ) : null}
          <PlainButton onPress={onPickCover}>Pick on field</PlainButton>
          {coverage ? (
            <p
              className="next-note"
              data-coverage-scheme={coverage.scheme?.name}
            >
              {coverageNote(coverage)}
            </p>
          ) : null}
        </AddRow>
      ) : null}
      {defense && otherAssignmentCalls.length > 0 ? (
        <AddRow
          {...fold("other-assignments")}
          summary={otherSummary}
          title="Other assignments"
        >
          <CallGrid
            calls={otherAssignmentCalls}
            label="Other assignments"
            onApply={(key) => onQuickCall(key, "line")}
            running={activePresets}
          />
        </AddRow>
      ) : null}
      {defense ? (
        <AddRow {...fold("alignment")} title="Alignment and depth">
          <div className="next-well-row">
            <SettledScrub
              fractionDigits={1}
              label="Depth"
              maxValue={20}
              minValue={0}
              onCommit={(depth) =>
                next.edit((document) =>
                  setMenDepthCommand(document, ids, depth),
                )
              }
              prefix="Depth"
              step={0.5}
              unit="yd"
              value={toHalfYard(manDepth(player))}
            />
            <ReadWell
              prefix="Shade"
              value={shadeWords(
                next.document,
                player,
                ballPosition(next.document).lateralYards,
              )}
            />
          </div>
          {targets.linebackers.length > 0 ? (
            <ShowBlitz adjust={next.adjust} men={targets.linebackers} />
          ) : null}
        </AddRow>
      ) : null}
      {targets.coverage.length > 0 ? (
        <AddRow
          {...fold("technique")}
          summary={techniqueWords(targets.coverage) || "Zone shade · leverage"}
          title="Technique"
        >
          <Technique adjust={next.adjust} men={targets.coverage} />
        </AddRow>
      ) : null}
      {defense ? (
        <AddRow
          {...fold("reads")}
          summary={readWords(next.document, player) || "Read keys · plaster"}
          title="Reads"
        >
          <Reads
            adjust={next.adjust}
            document={next.document}
            key={player.id}
            player={player}
            receivers={next.receivers}
          />
        </AddRow>
      ) : null}
    </NextPanel>
  );
}

/** His lines, each opening its own panel, with the way to take it off him. */
function LineList({
  lines,
  onHoverLine,
  onRemoveLine,
  onSelectLine,
}: {
  readonly lines: PlayerPanelProps["lines"];
  readonly onHoverLine: PlayerPanelProps["onHoverLine"];
  readonly onRemoveLine: (pathId: string) => void;
  readonly onSelectLine: (pathId: string) => void;
}) {
  if (lines.length === 0) return null;
  return (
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
  // The call it was drawn as, such as "D gap" for a Blitz.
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
        {call && call !== line.name ? (
          <span className="next-line-call">{call}</span>
        ) : null}
        <span aria-hidden="true" className="next-line-go">
          <Icon name="back" />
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
