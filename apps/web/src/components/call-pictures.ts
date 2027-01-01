import {
  applyPlayCommand,
  coverageCalls,
  coverageMenOf,
  frontCalls,
  frontMenOf,
  lineCallKeys,
  linebackerCalls,
  coverableReceivers,
  linebackerMenOf,
  protectionCalls,
  settleManCoverage,
  stockConcepts,
  type MovementPath,
  type PlayCommand,
  type PlayDocument,
  type PlayThumbnailTheme,
  type Player,
} from "@chalk/domain";
import {
  applyConceptCommand,
  applyCoverageCallCommand,
  applyFrontCallCommand,
  applyLinebackerCallCommand,
  applyLinePresetCommand,
  applyProtectionCommand,
  applyScreenLineCommand,
  linemenOf,
  SCREEN_LINE_CALL,
} from "@chalk/editor";

import { playThumbnailSvg } from "../library/play-thumbnail";
import type { PresetChoice } from "./preset-choices";

type CreateId = (prefix: string) => string;

/** Who a kind of call is drawn on, and what each of its calls does. */
interface Kind {
  /** The men it is given to. Theirs are the only lines in the picture. */
  readonly men: readonly Player[];
  /** The men who stand in the picture beside them, with no lines. */
  readonly beside: readonly Player[];
  /** Which lines are the call's, when it also gives some to men beside. */
  readonly isDrawn?: (path: MovementPath) => boolean;
  readonly calls: readonly {
    readonly key: string;
    readonly call: (
      bare: PlayDocument,
      createId: CreateId,
    ) => PlayCommand | undefined;
  }[];
}

function kindOf(document: PlayDocument, group: PresetChoice["group"]): Kind {
  const offense = document.players.filter(({ unit }) => unit !== "defense");
  const linemen = linemenOf(document);
  switch (group) {
    case "concept":
      return {
        men: offense,
        beside: [],
        calls: stockConcepts.map((concept) => ({
          key: concept.key,
          call: (bare, createId) =>
            applyConceptCommand(bare, concept, createId).command,
        })),
      };
    case "line": {
      const ids = linemen.map(({ id }) => id);
      return {
        men: linemen,
        beside: [],
        calls: [...lineCallKeys, SCREEN_LINE_CALL].map((key) => ({
          key,
          call: (bare, createId) =>
            key === SCREEN_LINE_CALL
              ? applyScreenLineCommand(bare, createId)
              : applyLinePresetCommand(bare, ids, key, createId),
        })),
      };
    }
    case "protection":
      // The men who may be kept in stand in every picture, so the one they
      // block in shows it.
      return {
        men: linemen,
        beside: coverableReceivers(document)
          .filter(({ kind }) => kind === "back" || kind === "tight")
          .map(({ player }) => player),
        isDrawn: ({ protection }) => protection !== undefined,
        calls: protectionCalls.map(({ key }) => ({
          key,
          call: (bare, createId) => applyProtectionCommand(bare, key, createId),
        })),
      };
    case "coverage":
      // The receivers are what a man coverage is about.
      return {
        men: coverageMenOf(document),
        beside: [...frontMenOf(document), ...offense],
        calls: coverageCalls.map(({ key }) => ({
          key,
          call: (bare, createId) =>
            applyCoverageCallCommand(bare, key, createId),
        })),
      };
    case "front":
      // The gaps are between the linemen across from them.
      return {
        men: frontMenOf(document),
        beside: linemen,
        calls: frontCalls.map(({ key }) => ({
          key,
          call: (bare, createId) => applyFrontCallCommand(bare, key, createId),
        })),
      };
    case "linebackers":
      return {
        men: linebackerMenOf(document),
        beside: [...frontMenOf(document), ...linemen],
        calls: linebackerCalls.map(({ key }) => ({
          key,
          call: (bare, createId) =>
            applyLinebackerCallCommand(bare, key, createId),
        })),
      };
  }
}

/**
 * A picture for each call of a kind, by its key in the catalogue: the call
 * drawn alone on the men it is given to, where they stand now. Their own
 * lines come off first, so the picture shows the call and nothing under it,
 * and so a call already on the field is drawn rather than taken off.
 */
export function callPictures(
  document: PlayDocument,
  group: PresetChoice["group"],
  theme: PlayThumbnailTheme = "dark",
): ReadonlyMap<string, string> {
  const { men, beside, calls, isDrawn } = kindOf(document, group);
  const called = new Set(men.map(({ id }) => id));
  const shown = new Set([...called, ...beside.map(({ id }) => id)]);
  // Everyone else keeps his lines: a screen reads its side off them.
  const bare: PlayDocument = {
    ...document,
    paths: document.paths.filter(
      ({ playerId, protection }) =>
        !called.has(playerId) && protection === undefined,
    ),
    assignments: [],
    labels: [],
  };
  // One unit call reads the others, and the picture is of this one alone.
  delete bare.unitCalls;
  delete bare.protection;

  return new Map(
    calls.map(({ key, call }) => {
      let made = 0;
      const command = call(
        bare,
        (prefix) => `${prefix}-picture-${(made += 1)}`,
      );
      // Man coverage finds its men as the edit settles, so it does here too.
      const after = command
        ? settleManCoverage(bare, applyPlayCommand(bare, command))
        : bare;
      const svg = playThumbnailSvg(
        {
          ...after,
          // The men called are what the picture is of, so a shadow defense's
          // are not drawn faint.
          unit: men[0]?.unit ?? document.unit,
          players: after.players.filter(({ id }) => shown.has(id)),
          paths: after.paths.filter(
            isDrawn ?? (({ playerId }) => called.has(playerId)),
          ),
        },
        theme,
      );
      return [
        `${group}:${key}`,
        `data:image/svg+xml,${encodeURIComponent(svg)}`,
      ];
    }),
  );
}
