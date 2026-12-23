/**
 * Defensive adjustments (ADR 0092): where the defense stands and the technique
 * it plays, set in the panel beside the field so the field shows each change.
 * Who rushes and who drops is not here: a Unit call or a man's own call says
 * that. A button moves men, a well shows where they stand, and a technique
 * stays pressed until it is pressed again.
 */
import {
  DEEP_STANCE_YARDS,
  defenderCoachingActions,
  defensiveFieldOf,
  defensiveReadKeys,
  isQuarterback,
  type DefensiveReadKey,
  type PlayDocument,
  type Player,
} from "@chalk/domain";
import {
  defensiveAdjustmentTargets,
  type DefensiveAdjustment,
} from "@chalk/editor";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "react-aria-components";

import type { DefenseAdjustmentsProps } from "../chrome";
import { AddRow, ControlToggle } from "../kit/controls";
import { shared, showingBlitz, techniqueWords } from "./defense-words";
import { toHalfYard } from "./panel-edits";
import { OptionalSegments, PlainButton, SettledScrub } from "./panel-parts";

type Adjust = (action: DefensiveAdjustment) => void;

/** What a row changes at the left, and its controls. */
function AdjustRow({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <div aria-label={label} className="next-adjust-row" role="group">
      <span aria-hidden="true" className="next-adjust-label">
        {label}
      </span>
      <div className="next-adjust-controls">{children}</div>
    </div>
  );
}

const average = (values: readonly number[]): number =>
  toHalfYard(values.reduce((sum, value) => sum + value, 0) / values.length);

/** Backers walked up to the line. They keep the jobs they have. */
export function ShowBlitz({
  men,
  adjust,
}: {
  readonly men: readonly Player[];
  readonly adjust: Adjust;
}) {
  return (
    <ControlToggle
      isSelected={showingBlitz(men)}
      onChange={(on) => adjust({ kind: "show-blitz", on })}
    >
      Show blitz
    </ControlToggle>
  );
}

/** How men in coverage play: over or under, inside or outside, and tight. */
export function Technique({
  men,
  adjust,
}: {
  readonly men: readonly Player[];
  readonly adjust: Adjust;
}) {
  return (
    <>
      <AdjustRow label="Zone shade">
        <OptionalSegments
          label="Zone shade"
          onChange={(shade) =>
            adjust({
              kind: "shade",
              ...(shade === "underneath" || shade === "overtop"
                ? { shade }
                : {}),
            })
          }
          options={[
            { id: "underneath", name: "Under" },
            { id: "overtop", name: "Over" },
          ]}
          value={shared(men, "depthShade")}
        />
      </AdjustRow>
      <AdjustRow label="Leverage">
        <OptionalSegments
          label="Leverage"
          onChange={(leverage) =>
            adjust({
              kind: "leverage",
              ...(leverage === "inside" || leverage === "outside"
                ? { leverage }
                : {}),
            })
          }
          options={[
            { id: "inside", name: "Inside" },
            { id: "outside", name: "Outside" },
          ]}
          value={shared(men, "leverage")}
        />
      </AdjustRow>
      <AdjustRow label="Zones">
        <ControlToggle
          isSelected={shared(men, "aggressive") === true}
          onChange={(on) => adjust({ kind: "aggressive", on })}
        >
          Aggressive
        </ControlToggle>
      </AdjustRow>
    </>
  );
}

/** How far off the ball and how far out from it these men stand. */
function Spacing({
  label,
  men,
  position,
  document,
  adjust,
}: {
  readonly label: string;
  readonly men: readonly Player[];
  readonly position: "corners" | "safeties";
  readonly document: PlayDocument;
  readonly adjust: Adjust;
}) {
  const ball = defensiveFieldOf(document).ballLateralYards;
  const depth = average(men.map((man) => man.position.depthYards));
  const well = (
    axis: "depth" | "width",
    value: number,
    minValue: number,
    maxValue: number,
  ) => (
    <SettledScrub
      fractionDigits={1}
      label={`${label} ${axis}`}
      maxValue={maxValue}
      minValue={minValue}
      onCommit={(yards) =>
        adjust({ kind: "secondary-align", position, axis, yards })
      }
      prefix={axis === "depth" ? "D" : "W"}
      step={0.5}
      unit="yd"
      value={value}
    />
  );
  return (
    <AdjustRow label={label}>
      {well(
        "depth",
        depth,
        // A safety brought nearer than this is a man in the box, whose depth
        // is set in his own panel.
        position === "safeties" ? Math.min(depth, DEEP_STANCE_YARDS) : 1,
        30,
      )}
      {well(
        "width",
        average(men.map((man) => Math.abs(man.position.lateralYards - ball))),
        0,
        toHalfYard(document.fieldProfile.widthYards / 2 - 1),
      )}
    </AdjustRow>
  );
}

/**
 * The row for the whole defense, or for the defenders picked. It has the
 * controls of the men it changes and no others.
 */
export function DefenseAdjustments({
  document,
  playerIds,
  adjust,
  isExpanded,
  onExpandedChange,
  onTips,
}: DefenseAdjustmentsProps) {
  const targets = defensiveAdjustmentTargets(document, playerIds);
  const row = useRef<HTMLDivElement>(null);
  const wasExpanded = useRef(isExpanded);
  // "Adjust defense" over the field opens the row from outside it, where it
  // may be under the fold of the panel.
  useEffect(() => {
    if (isExpanded && !wasExpanded.current)
      row.current?.scrollIntoView({ block: "nearest" });
    wasExpanded.current = isExpanded;
  }, [isExpanded]);
  if (targets.all.length === 0) return null;
  const secondary = targets.corners.length + targets.safeties.length > 0;
  const on = [
    showingBlitz(targets.linebackers) && "Show blitz",
    techniqueWords(targets.coverage),
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <div className="next-adjust" ref={row}>
      <AddRow
        isExpanded={isExpanded}
        onExpandedChange={onExpandedChange}
        summary={on || "Shift · press"}
        title="Defensive adjustments"
      >
        {playerIds ? (
          <p className="next-note">
            Changes the {targets.all.length}{" "}
            {targets.all.length === 1 ? "defender" : "defenders"} picked.
          </p>
        ) : null}
        {targets.front.length > 0 ? (
          <AdjustRow label="Front">
            <PlainButton
              onPress={() => adjust({ kind: "front-shift", direction: -1 })}
            >
              Shift left
            </PlainButton>
            <PlainButton
              onPress={() => adjust({ kind: "front-shift", direction: 1 })}
            >
              Shift right
            </PlainButton>
            <PlainButton
              onPress={() => adjust({ kind: "front-spacing", wider: false })}
            >
              Tighten
            </PlainButton>
            <PlainButton
              onPress={() => adjust({ kind: "front-spacing", wider: true })}
            >
              Widen
            </PlainButton>
          </AdjustRow>
        ) : null}
        {targets.linebackers.length > 0 ? (
          <AdjustRow label="Linebackers">
            <ShowBlitz adjust={adjust} men={targets.linebackers} />
          </AdjustRow>
        ) : null}
        {secondary ? (
          <AdjustRow label="Secondary">
            <PlainButton
              onPress={() => adjust({ kind: "cushion", cushion: "press" })}
            >
              Press
            </PlainButton>
            <PlainButton
              onPress={() => adjust({ kind: "cushion", cushion: "back-off" })}
            >
              Back off
            </PlainButton>
          </AdjustRow>
        ) : null}
        {targets.corners.length > 0 ? (
          <Spacing
            adjust={adjust}
            document={document}
            label="Corners"
            men={targets.corners}
            position="corners"
          />
        ) : null}
        {targets.safeties.length > 0 ? (
          <Spacing
            adjust={adjust}
            document={document}
            label="Safeties"
            men={targets.safeties}
            position="safeties"
          />
        ) : null}
        {targets.coverage.length > 0 ? (
          <Technique adjust={adjust} men={targets.coverage} />
        ) : null}
        {onTips ? (
          <Button className="next-adjust-tips" onPress={onTips}>
            Defensive tips
          </Button>
        ) : null}
      </AddRow>
    </div>
  );
}

/**
 * Whether the offense reads him, whom he reads, and whom he stays with when
 * the quarterback scrambles.
 */
export function Reads({
  document,
  player,
  receivers,
  adjust,
}: {
  readonly document: PlayDocument;
  readonly player: Player;
  readonly receivers: readonly { readonly id: string; readonly name: string }[];
  readonly adjust: Adjust;
}) {
  const actions = defenderCoachingActions(document, player.id);
  const readOf = (perspective: "offense-key" | "defensive-read") =>
    actions.find(
      (action) => action.kind === "read" && action.perspective === perspective,
    );
  const targetOf = (action: (typeof actions)[number] | undefined) =>
    action && "target" in action && action.target?.kind === "player"
      ? action.target.playerId
      : undefined;
  const offenseKey = readOf("offense-key");
  const hisRead = readOf("defensive-read");
  const plaster = actions.find((action) => action.kind === "plaster");
  const offense = document.players.filter((man) => man.unit !== "defense");
  // Every one of these reads starts with the quarterback.
  const watching =
    targetOf(hisRead) ??
    (offense.find((man) => isQuarterback(document, man)) ?? offense[0])?.id;
  const read = (value: string) =>
    (value || undefined) as DefensiveReadKey | undefined;
  const setHisRead = (value: string, targetId: string | undefined) => {
    const key = read(value);
    adjust({
      kind: "read",
      playerId: player.id,
      perspective: "defensive-read",
      ...(key ? { read: key } : {}),
      ...(targetId ? { targetId } : {}),
    });
  };
  const readOptions = (
    <>
      <option value="">None</option>
      {defensiveReadKeys.map(({ key, name }) => (
        <option key={key} value={key}>
          {name}
        </option>
      ))}
    </>
  );
  const hisReadKey = hisRead?.kind === "read" ? hisRead.read : "";
  return (
    <>
      <label className="next-select">
        <span className="next-well-prefix">Offense reads him</span>
        <select
          aria-label="Offense read key"
          onChange={(event) => {
            const key = read(event.target.value);
            adjust({
              kind: "read",
              playerId: player.id,
              perspective: "offense-key",
              ...(key ? { read: key } : {}),
            });
          }}
          value={offenseKey?.kind === "read" ? offenseKey.read : ""}
        >
          {readOptions}
        </select>
      </label>
      {offense.length > 0 ? (
        <>
          <label className="next-select">
            <span className="next-well-prefix">He reads</span>
            <select
              aria-label="Defensive read"
              onChange={(event) => setHisRead(event.target.value, watching)}
              value={hisReadKey}
            >
              {readOptions}
            </select>
          </label>
          {hisReadKey ? (
            <label className="next-select">
              <span className="next-well-prefix">Watching</span>
              <select
                aria-label="Offensive player to watch"
                onChange={(event) => setHisRead(hisReadKey, event.target.value)}
                value={watching}
              >
                {offense.map((man, index) => (
                  <option key={man.id} value={man.id}>
                    {man.label || man.role || `Player ${index + 1}`}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="next-select">
            <span className="next-well-prefix">Plasters</span>
            <select
              aria-label="Plaster receiver"
              onChange={(event) =>
                adjust({
                  kind: "plaster",
                  playerId: player.id,
                  ...(event.target.value
                    ? { targetId: event.target.value }
                    : {}),
                })
              }
              value={targetOf(plaster) ?? ""}
            >
              <option value="">Nobody</option>
              {receivers.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p className="next-note">
            Plaster is for a scramble: he stays with this receiver. His coverage
            does not change.
          </p>
        </>
      ) : (
        <p className="next-note">
          Put an offense on the field to give him a read or a receiver to
          plaster.
        </p>
      )}
    </>
  );
}
