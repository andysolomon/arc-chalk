/**
 * Two men or more picked out, in the new shell (W-000015), drawn from
 * board 06: how many and who, a strip that lines them up, their split and
 * depth in scrub wells, what can be done to them together, one colour for
 * all their lines, and Defensive adjustments.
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
import { AddRow, Picker } from "../kit/controls";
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
  IconStrip,
  NextPanel,
  OpenRow,
  Section,
  SettledScrub,
  Swatches,
} from "./panel-parts";

/** What the scheme picker says before the defenders picked share one. */
const NO_SCHEME = "Choose coverage…";

export function GroupPanel({
  document,
  selection,
  edit,
  adjustDefense,
}: GroupPanelProps) {
  const ids = selection
    .filter(({ kind }) => kind === "player")
    .map(({ id }) => id);
  const men = document.players.filter(({ id }) => ids.includes(id));
  const letters = men
    .map((man) => man.label.trim())
    .filter(Boolean)
    .join(", ");
  const options = selectionAssignmentOptions(document, ids);
  const grouped = ungroupSelectionCommand(document, selection) !== undefined;
  const depthLine = arrangePlayers(document, ids, "depth");
  const spaced = arrangePlayers(document, ids, "splits");
  const ball = ballPosition(document).lateralYards;
  const split = toHalfYard(menSplit(men));
  const depth = toHalfYard(
    men.reduce((total, man) => total + manDepth(man), 0) /
      Math.max(1, men.length),
  );
  const defenders = men.filter(({ unit }) => unit === "defense");
  const designation = selectionDesignation(document, ids)?.name;
  const color = men[0]?.color;
  const sameColor =
    color !== undefined && men.every((man) => man.color === color);

  return (
    <NextPanel
      label="Selection panel"
      {...(sameColor && color ? { color } : {})}
    >
      <Section label="Selection">
        <div className="next-head">
          <h2 className="next-head-name">
            {men.length} {men.length === 1 ? "player" : "players"} selected
          </h2>
          {letters ? <span className="next-head-aside">{letters}</span> : null}
        </div>
        <IconStrip
          items={[
            {
              icon: "alignLeft",
              label: depthLine.reason ?? "Align depth",
              onPress: () =>
                edit(
                  (current) => arrangePlayers(current, ids, "depth").command,
                ),
              isDisabled: depthLine.command === undefined,
            },
            {
              icon: "distribute",
              label: spaced.reason ?? "Space evenly",
              onPress: () =>
                edit(
                  (current) => arrangePlayers(current, ids, "splits").command,
                ),
              isDisabled: spaced.command === undefined,
            },
            {
              icon: "mirror",
              label: "Mirror selection",
              onPress: () => edit((current) => mirrorMenCommand(current, ids)),
            },
            grouped
              ? {
                  icon: "group",
                  label: "Ungroup",
                  onPress: () =>
                    edit((current) =>
                      ungroupSelectionCommand(current, selection),
                    ),
                }
              : {
                  icon: "group",
                  label: "Group",
                  onPress: () =>
                    edit((current, createId) =>
                      groupSelectionCommand(current, selection, createId),
                    ),
                },
          ]}
          label="Line up"
        />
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
      </Section>
      <Section title="Combination actions">
        {grouped ? null : (
          <ActionRow
            keys="⌘G"
            onPress={() =>
              edit((current, createId) =>
                groupSelectionCommand(current, selection, createId),
              )
            }
          >
            Group players
          </ActionRow>
        )}
        {options.trips ? (
          <>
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
          </>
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
        <ActionRow
          onPress={() => edit((current) => mirrorMenCommand(current, ids))}
        >
          Mirror selection
        </ActionRow>
        {options.coverage ? (
          <Picker
            label="Scheme"
            onChange={(name) => {
              const call = coverageCalls.find((each) => each.name === name);
              if (call)
                edit((current, createId) =>
                  coverageSelectionCommand(current, ids, call.key, createId),
                );
            }}
            options={[NO_SCHEME, ...coverageCalls.map(({ name }) => name)]}
            value={
              coverageCalls.find(({ name }) => name === designation)?.name ??
              NO_SCHEME
            }
          />
        ) : null}
      </Section>
      <AddRow title="Batch route color">
        <Swatches
          colors={routeColorChoices}
          label="Route color"
          onPick={(picked) =>
            edit((current) => colorMenLinesCommand(current, ids, picked))
          }
        />
      </AddRow>
      {adjustDefense &&
      document.players.some(({ unit }) => unit === "defense") ? (
        <OpenRow
          onPress={() => adjustDefense(defenders.map(({ id }) => id))}
          title="Defensive adjustments"
        />
      ) : null}
    </NextPanel>
  );
}
