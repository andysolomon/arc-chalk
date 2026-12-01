/**
 * A man's panel in the new shell (W-000015), drawn from boards 03, 24 and
 * 27: who he is and his tags, a strip of what can be done to him, what he
 * can be drawn or assigned, his quick calls, and the rest folded under "+"
 * rows. Every edit goes through the panel's `edit`, so each is one undo.
 */
import {
  ballPosition,
  isLineman,
  motionCalls,
  routePresetNames,
  type Player,
} from "@chalk/domain";
import { buildDeleteCommand } from "@chalk/editor";
import { useEffect } from "react";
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
import {
  ActionRow,
  CallGrid,
  IconStrip,
  NextPanel,
  OpenRow,
  PanelHead,
  PlainButton,
  ReadWell,
  Section,
  SettledScrub,
  Swatches,
  TextWell,
} from "./panel-parts";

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
    onToggle,
    open,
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
  const choices = drawChoicesFor(player);
  const ids = [player.id];
  // A "+" row folds the way the Coach left it on this device. The boards
  // draw some open, so those remember being closed instead.
  const fold = (id: string, openFirst = false) => {
    const key = openFirst ? `${id}-closed` : id;
    return {
      isExpanded: openFirst ? !open[key] : (open[key] ?? false),
      onExpandedChange: () => onToggle(key),
    };
  };
  // Folded, the other positions' calls say the one he runs from them, so a
  // corner sent through a gap still reads as sent; otherwise what is there.
  const otherRunning = otherAssignmentCalls.filter(({ key }) =>
    activePresets.has(key),
  );
  const otherSummary = (
    otherRunning.length > 0 ? otherRunning : otherAssignmentCalls.slice(0, 4)
  )
    .map(({ name }) => name)
    .join(" · ");
  const flipLabel =
    defense || quarterback
      ? "Flip his assignments"
      : lineman
        ? "Flip his block"
        : "Flip his routes";

  return (
    <NextPanel color={player.color} label={`${letter || "Player"} panel`}>
      <Section label="Player">
        <PanelHead
          backLabel={backLabel}
          letter={letter}
          name={role || "Player"}
          onBack={onDeselect}
          unit={player.unit}
        />
        <div className="next-well-row">
          <TextWell
            label="Letter"
            narrow
            onChange={(value) => onText("label", value)}
            onCommit={() => onTextCommitted("label")}
            placeholder="X"
            prefix="ID"
            value={text.label}
          />
          <TextWell
            label="Tag under"
            onChange={(value) => onText("sublabel", value)}
            onCommit={() => onTextCommitted("sublabel")}
            placeholder="FLAT, STICK…"
            prefix="Tag"
            value={text.sublabel}
          />
        </div>
        <IconStrip
          items={[
            {
              icon: "flipH",
              label: flipLabel,
              onPress: onFlip,
              isDisabled: lines.length === 0,
            },
            {
              icon: "mirror",
              label: "Mirror him across the ball",
              onPress: () =>
                next.edit((document) => mirrorMenCommand(document, ids)),
            },
            {
              icon: "reset",
              label: "Put him back on his spot",
              onPress: () =>
                next.edit((document) => resetManCommand(document, player.id)),
            },
            {
              icon: "trash",
              label: "Clear his lines",
              onPress: () =>
                next.edit((document) =>
                  buildDeleteCommand(document, [
                    { kind: "player", id: player.id },
                  ]),
                ),
              isDisabled: lines.length === 0,
            },
          ]}
          label="Player actions"
        />
      </Section>
      <Section title={defense ? "Assign" : "Draw"}>
        {choices.map((choice, index) => (
          <ActionRow
            isDisabled={hasCall && choice.kind === "route"}
            isSelected={
              next.drawing === undefined
                ? index === 0
                : next.drawing === choice.kind
            }
            key={choice.kind}
            keys={choice.shortcut}
            onPress={() => onDraw(choice.kind)}
          >
            {defense ? choice.label : `Draw ${choice.label.toLowerCase()}`}
          </ActionRow>
        ))}
        {defense ? (
          <ActionRow isSelected={pickingCover} onPress={onPickCover}>
            Man coverage
          </ActionRow>
        ) : null}
      </Section>
      {runner ? (
        <Section
          aside={routes.length > 0 ? "Base stem" : undefined}
          title="Quick routes"
        >
          <CallGrid
            calls={routePresetNames}
            label="Quick routes"
            onApply={(key) => onQuickCall(key, "route")}
            running={activePresets}
          />
        </Section>
      ) : null}
      {quarterback ? (
        <>
          <Section title="Quick pass calls">
            <CallGrid
              calls={quarterbackPassCalls}
              label="Quick pass calls"
              onApply={(key) => onQuickCall(key, "route")}
              running={activePresets}
            />
          </Section>
          <Section title="Quick run calls">
            <CallGrid
              calls={quarterbackRunCalls}
              label="Quick run calls"
              onApply={(key) => onQuickCall(key, "route")}
              running={activePresets}
            />
          </Section>
        </>
      ) : null}
      {lineman ? (
        <Section title="Quick blocks">
          <CallGrid
            calls={quickBlockCalls}
            label="Quick blocks"
            onApply={(key) => onQuickCall(key, "line")}
            running={activePresets}
          />
        </Section>
      ) : null}
      {defense ? (
        <Section title="Quick assignments">
          <CallGrid
            calls={assignmentCalls}
            label="Quick assignments"
            onApply={(key) => onQuickCall(key, "line")}
            running={activePresets}
          />
        </Section>
      ) : null}
      {runner ? (
        <AddRow {...fold("next-player-alternates")} title="Alternate route">
          <LineList
            lines={routes}
            onHoverLine={onHoverLine}
            onRemoveLine={onRemoveLine}
            onSelectLine={onSelectLine}
          />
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
          ) : (
            <p className="next-note">
              No route yet. Pick one above, or draw one.
            </p>
          )}
        </AddRow>
      ) : assigned.length > 0 ? (
        <AddRow
          {...fold("next-player-lines")}
          title={lineman ? "Block" : "Assignment"}
        >
          <LineList
            lines={assigned}
            onHoverLine={onHoverLine}
            onRemoveLine={onRemoveLine}
            onSelectLine={onSelectLine}
          />
        </AddRow>
      ) : null}
      {runner || motions.length > 0 ? (
        <AddRow {...fold("next-player-motion")} title="Motion at snap">
          {motions.length > 0 ? (
            <LineList
              lines={motions}
              onHoverLine={onHoverLine}
              onRemoveLine={onRemoveLine}
              onSelectLine={onSelectLine}
            />
          ) : (
            <CallGrid
              calls={motionCalls}
              label="Add a pre-snap motion"
              onApply={onAddMotion}
              running={new Set()}
            />
          )}
        </AddRow>
      ) : null}
      {runner ? (
        <AddRow {...fold("next-player-quick-blocks")} title="Quick blocks">
          <CallGrid
            calls={quickBackBlockCalls}
            label="Quick blocks"
            onApply={(key) => onQuickCall(key, "line")}
            running={activePresets}
          />
        </AddRow>
      ) : null}
      {defense ? (
        <AddRow {...fold("next-player-cover")} title="Picking his man">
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
          {...fold("next-player-other-assignments")}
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
        <AddRow
          {...fold("next-player-alignment", true)}
          title="Alignment and depth"
        >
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
        </AddRow>
      ) : null}
      <AddRow {...fold("next-player-appearance", !defense)} title="Appearance">
        <Appearance onAppearance={onAppearance} player={player} />
      </AddRow>
      {next.adjustDefense ? (
        <OpenRow onPress={next.adjustDefense} title="Defensive adjustments" />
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
