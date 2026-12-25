/**
 * Two men or more picked out (ADR 0108): who they are, the yards between them
 * drawn, their split and depth in scrub wells, the ways to line them up, what
 * can be done to them together, one color for all their lines, and Defensive
 * adjustments for the defenders among them. A way to line them up that is off
 * says why on its row (ADR 0106).
 */
import { ballPosition, coverageCalls } from "@chalk/domain";
import {
  arrangePlayers,
  coverageSelectionCommand,
  doubleTeamSelectionCommand,
  groupSelectionCommand,
  selectionAssignmentOptions,
  selectionDesignation,
  tripsSelectionCommand,
  ungroupSelectionCommand,
} from "@chalk/editor";

import { routeColorChoices } from "../../components/inspector-choices";
import type { GroupPanelProps } from "../chrome";
import { Picker } from "../kit/controls";
import { GroupPicture } from "./group-picture";
import {
  colorMenLinesCommand,
  manDepth,
  menSplit,
  mirrorMenCommand,
  setMenDepthCommand,
  setMenSplitCommand,
  toHalfYard,
} from "./panel-edits";
import {
  ActionRow,
  ButtonRow,
  More,
  NextPanel,
  PanelHead,
  PickedActs,
  Section,
  SettledScrub,
  Swatches,
} from "./panel-parts";

/** What the scheme picker says before the defenders picked share one. */
const NO_SCHEME = "Choose coverage…";
/** As many men as the head names and the picture has room for. */
const MOST_NAMED = 4;
const MOST_DRAWN = 6;

/** "Y, H and Z" while every one of a few men has a mark, and else how many. */
function namesOf(marks: readonly string[]): string {
  if (marks.length > MOST_NAMED || marks.some((mark) => mark === "")) {
    return `${marks.length} ${marks.length === 1 ? "player" : "players"}`;
  }
  return [marks.slice(0, -1).join(", "), marks.at(-1)]
    .filter(Boolean)
    .join(" and ");
}

export function GroupPanel({
  document,
  selection,
  edit,
  adjustments,
  marks,
  picked,
}: GroupPanelProps) {
  const ids = selection
    .filter(({ kind }) => kind === "player")
    .map(({ id }) => id);
  const men = document.players
    .filter(({ id }) => ids.includes(id))
    .map((player) => ({
      player,
      mark: marks.get(player.id) ?? player.label.trim(),
    }))
    .sort(
      (one, other) =>
        one.player.position.lateralYards - other.player.position.lateralYards,
    );
  const players = men.map(({ player }) => player);
  const name = namesOf(men.map(({ mark }) => mark));
  const options = selectionAssignmentOptions(document, ids);
  const grouped = ungroupSelectionCommand(document, selection) !== undefined;
  const depthLine = arrangePlayers(document, ids, "depth");
  const spaced = arrangePlayers(document, ids, "splits");
  const ball = ballPosition(document).lateralYards;
  const split = toHalfYard(menSplit(players));
  const depth = toHalfYard(
    players.reduce((total, man) => total + manDepth(man), 0) /
      Math.max(1, players.length),
  );
  const designation = selectionDesignation(document, ids)?.name;
  // The colours their lines are drawn in: one, when they all share it.
  const lineColors = new Set(
    document.paths
      .filter(({ playerId }) => ids.includes(playerId))
      .map(({ style }) => style.color),
  );
  const [lineColor] = lineColors;
  const together = options.trips || options.doubleTeam || options.coverage;

  return (
    <NextPanel
      head={
        <PanelHead name={name}>
          <More name={name}>
            {(close) => <PickedActs close={close} picked={picked} />}
          </More>
        </PanelHead>
      }
      label="Selection panel"
    >
      {/* Men stacked on one spot across the field have no gaps to show. */}
      {men.length <= MOST_DRAWN && split >= 1 ? (
        <GroupPicture men={men} />
      ) : null}
      <div className="next-well-row">
        <SettledScrub
          fractionDigits={1}
          label="Split"
          maxValue={53}
          minValue={0}
          onCommit={(yards) =>
            edit((current) => setMenSplitCommand(current, ids, yards, ball))
          }
          prefix="Split"
          step={0.5}
          unit="yd"
          value={split}
        />
        <SettledScrub
          fractionDigits={1}
          label="Depth"
          maxValue={20}
          minValue={0}
          onCommit={(yards) =>
            edit((current) => setMenDepthCommand(current, ids, yards))
          }
          prefix="Depth"
          step={0.5}
          unit="yd"
          value={depth}
        />
      </div>
      <div aria-label="Line up" className="next-stack" role="group">
        <ActionRow
          isDisabled={depthLine.command === undefined}
          onPress={() =>
            edit((current) => arrangePlayers(current, ids, "depth").command)
          }
          reason={depthLine.reason}
        >
          Same depth
        </ActionRow>
        <ActionRow
          isDisabled={spaced.command === undefined}
          onPress={() =>
            edit((current) => arrangePlayers(current, ids, "splits").command)
          }
          reason={spaced.reason}
        >
          Even splits
        </ActionRow>
      </div>
      <ButtonRow>
        <ActionRow
          onPress={() => edit((current) => mirrorMenCommand(current, ids))}
        >
          Mirror selection
        </ActionRow>
        {grouped ? (
          <ActionRow
            onPress={() =>
              edit((current) => ungroupSelectionCommand(current, selection))
            }
          >
            Ungroup
          </ActionRow>
        ) : (
          <ActionRow
            keys="⌘G"
            onPress={() =>
              edit((current, createId) =>
                groupSelectionCommand(current, selection, createId),
              )
            }
          >
            Group
          </ActionRow>
        )}
      </ButtonRow>
      {together ? (
        <Section title="Combination actions">
          {options.trips ? (
            <ButtonRow>
              <ActionRow
                isSelected={designation === "Trips left"}
                onPress={() =>
                  edit((current, createId) =>
                    tripsSelectionCommand(current, ids, "left", createId),
                  )
                }
              >
                Trips left
              </ActionRow>
              <ActionRow
                isSelected={designation === "Trips right"}
                onPress={() =>
                  edit((current, createId) =>
                    tripsSelectionCommand(current, ids, "right", createId),
                  )
                }
              >
                Trips right
              </ActionRow>
            </ButtonRow>
          ) : null}
          {options.doubleTeam ? (
            <ActionRow
              onPress={() =>
                edit((current, createId) =>
                  doubleTeamSelectionCommand(current, ids, createId),
                )
              }
            >
              Double team
            </ActionRow>
          ) : null}
          {options.coverage ? (
            <Picker
              label="Scheme"
              onChange={(scheme) => {
                const call = coverageCalls.find((each) => each.name === scheme);
                if (call)
                  edit((current, createId) =>
                    coverageSelectionCommand(current, ids, call.key, createId),
                  );
              }}
              options={[
                NO_SCHEME,
                ...coverageCalls.map(({ name: scheme }) => scheme),
              ]}
              value={
                coverageCalls.find((call) => call.name === designation)?.name ??
                NO_SCHEME
              }
            />
          ) : null}
        </Section>
      ) : null}
      {lineColors.size > 0 ? (
        <Section title="Route color">
          <Swatches
            colors={routeColorChoices}
            label="Route color"
            onPick={(color) =>
              edit((current) => colorMenLinesCommand(current, ids, color))
            }
            value={lineColors.size === 1 ? lineColor : undefined}
          />
        </Section>
      ) : null}
      {adjustments}
    </NextPanel>
  );
}
