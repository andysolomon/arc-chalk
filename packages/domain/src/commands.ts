import * as z from "zod/mini";

import { canonicalStringify } from "./canonical";
import { defensiveLineKinds, flipStrengthWords } from "./classifications";
import { stockConcepts } from "./concepts";
import { filmReferenceSchema, playAttachmentSchema } from "./assets";
import { holdPathsInsideSidelines, mirrorPlayGeometry } from "./geometry";
import { routeCallName } from "./quarterback";
import { linePresetByKey, routePresetNames } from "./route-catalogue";
import { mirroredCallKey } from "./sided-calls";
import {
  assignmentSchema,
  conceptSourceSchema,
  coordinateSchema,
  defensiveCallSourceSchema,
  unitCallsSchema,
  entityIdSchema,
  protectionSchema,
  formationSourceSchema,
  fieldProfileSchema,
  movementPathSchema,
  nameSchema,
  playDocumentSchema,
  playTypeReferenceSchema,
  playUnitSchema,
  playerSchema,
  textLabelSchema,
  type Assignment,
  type FormationSlotBinding,
  type PlayDocument,
} from "./schema";

/**
 * A Coach edit is stored as a semantic command rather than a Play snapshot, so
 * undo history stays small enough to persist and stays readable across
 * releases.
 */
export class PlayCommandError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlayCommandError";
  }
}

const insertIndexSchema = z.number().check(z.int(), z.nonnegative());

function insertionSchema<Item extends z.ZodMiniType>(item: Item) {
  return z.array(z.object({ index: insertIndexSchema, item }));
}

const setPlayNameSchema = z.object({
  kind: z.literal("set-play-name"),
  name: nameSchema,
  /** Given with a name Chalk chose. Left out, the name is the Coach's. */
  autoName: z.optional(nameSchema),
});
const setNotesSchema = z.object({
  kind: z.literal("set-notes"),
  notes: z.string(),
});
const setTagsSchema = z.object({
  kind: z.literal("set-tags"),
  tags: z.array(z.string()),
});
const setPersonnelLabelSchema = z.object({
  kind: z.literal("set-personnel-label"),
  personnelLabel: z.optional(z.string()),
});
const setPlayTypeSchema = z.object({
  kind: z.literal("set-play-type"),
  playType: z.optional(playTypeReferenceSchema),
});
const setUnitSchema = z.object({
  kind: z.literal("set-unit"),
  unit: playUnitSchema,
});
const setFieldProfileSchema = z.object({
  kind: z.literal("set-field-profile"),
  fieldProfile: fieldProfileSchema,
});
const setConceptSourceSchema = z.object({
  kind: z.literal("set-concept-source"),
  conceptSource: z.optional(conceptSourceSchema),
});
const setFormationSourceSchema = z.object({
  kind: z.literal("set-formation-source"),
  formationSource: z.optional(formationSourceSchema),
});
const setDefensiveCallSourceSchema = z.object({
  kind: z.literal("set-defensive-call-source"),
  defensiveCallSource: z.optional(defensiveCallSourceSchema),
});
const setUnitCallsSchema = z.object({
  kind: z.literal("set-unit-calls"),
  unitCalls: z.optional(unitCallsSchema),
});
const setProtectionSchema = z.object({
  kind: z.literal("set-protection"),
  protection: z.optional(protectionSchema),
});
const insertPlayersSchema = z.object({
  kind: z.literal("insert-players"),
  players: insertionSchema(playerSchema),
});
const removePlayersSchema = z.object({
  kind: z.literal("remove-players"),
  playerIds: z.array(entityIdSchema),
});
const movePlayersSchema = z.object({
  kind: z.literal("move-players"),
  moves: z.array(
    z.object({ playerId: entityIdSchema, position: coordinateSchema }),
  ),
});
const updatePlayerSchema = z.object({
  kind: z.literal("update-player"),
  player: playerSchema,
});
const insertPathsSchema = z.object({
  kind: z.literal("insert-paths"),
  paths: insertionSchema(movementPathSchema),
});
const removePathsSchema = z.object({
  kind: z.literal("remove-paths"),
  pathIds: z.array(entityIdSchema),
});
const updatePathSchema = z.object({
  kind: z.literal("update-path"),
  path: movementPathSchema,
});
const insertLabelsSchema = z.object({
  kind: z.literal("insert-labels"),
  labels: insertionSchema(textLabelSchema),
});
const insertAttachmentsSchema = z.object({
  kind: z.literal("insert-attachments"),
  attachments: insertionSchema(playAttachmentSchema),
});
const removeAttachmentsSchema = z.object({
  kind: z.literal("remove-attachments"),
  attachmentIds: z.array(entityIdSchema).check(z.minLength(1)),
});
const updateAttachmentSchema = z.object({
  kind: z.literal("update-attachment"),
  attachment: playAttachmentSchema,
});
const insertFilmReferencesSchema = z.object({
  kind: z.literal("insert-film-references"),
  filmReferences: insertionSchema(filmReferenceSchema),
});
const removeFilmReferencesSchema = z.object({
  kind: z.literal("remove-film-references"),
  filmReferenceIds: z.array(entityIdSchema).check(z.minLength(1)),
});
const updateFilmReferenceSchema = z.object({
  kind: z.literal("update-film-reference"),
  filmReference: filmReferenceSchema,
});
const removeLabelsSchema = z.object({
  kind: z.literal("remove-labels"),
  labelIds: z.array(entityIdSchema),
});
const updateLabelSchema = z.object({
  kind: z.literal("update-label"),
  label: textLabelSchema,
});
const insertAssignmentsSchema = z.object({
  kind: z.literal("insert-assignments"),
  assignments: insertionSchema(assignmentSchema),
});
const removeAssignmentsSchema = z.object({
  kind: z.literal("remove-assignments"),
  assignmentIds: z.array(entityIdSchema),
});
const updateAssignmentSchema = z.object({
  kind: z.literal("update-assignment"),
  assignment: assignmentSchema,
});
const mirrorPlaySchema = z.object({ kind: z.literal("mirror-play") });

const primitivePlayCommandSchemas = [
  setPlayNameSchema,
  setNotesSchema,
  setTagsSchema,
  setPersonnelLabelSchema,
  setPlayTypeSchema,
  setUnitSchema,
  setFieldProfileSchema,
  setConceptSourceSchema,
  setFormationSourceSchema,
  setDefensiveCallSourceSchema,
  setUnitCallsSchema,
  setProtectionSchema,
  insertPlayersSchema,
  removePlayersSchema,
  movePlayersSchema,
  updatePlayerSchema,
  insertPathsSchema,
  removePathsSchema,
  updatePathSchema,
  insertLabelsSchema,
  removeLabelsSchema,
  updateLabelSchema,
  insertAssignmentsSchema,
  removeAssignmentsSchema,
  updateAssignmentSchema,
  insertAttachmentsSchema,
  removeAttachmentsSchema,
  updateAttachmentSchema,
  insertFilmReferencesSchema,
  removeFilmReferencesSchema,
  updateFilmReferenceSchema,
  mirrorPlaySchema,
] as const;

export const primitivePlayCommandSchema = z.discriminatedUnion(
  "kind",
  primitivePlayCommandSchemas,
);

/**
 * One Coach gesture — a multi-selection drag, a paste, a delete with its
 * dependents — is one batch, so it undoes as one step.
 */
export const batchPlayCommandSchema = z.object({
  kind: z.literal("batch"),
  label: z.optional(nameSchema),
  commands: z.array(primitivePlayCommandSchema),
});

export const playCommandSchema = z.discriminatedUnion("kind", [
  ...primitivePlayCommandSchemas,
  batchPlayCommandSchema,
]);

export type PrimitivePlayCommand = z.infer<typeof primitivePlayCommandSchema>;
export type BatchPlayCommand = z.infer<typeof batchPlayCommandSchema>;
export type PlayCommand = z.infer<typeof playCommandSchema>;

export type PlayLayer = "players" | "paths" | "labels" | "assignments";
type ItemLayer = PlayLayer | "attachments" | "filmReferences";

interface Insertion<Item> {
  readonly index: number;
  readonly item: Item;
}

function insertAll<Item>(
  items: readonly Item[],
  insertions: readonly Insertion<Item>[],
  layer: ItemLayer,
): Item[] {
  const next = [...items];
  for (const { index, item } of [...insertions].sort(
    (left, right) => left.index - right.index,
  )) {
    if (index > next.length) {
      throw new PlayCommandError(
        `Cannot insert into ${layer} at index ${index}.`,
      );
    }
    next.splice(index, 0, item);
  }
  return next;
}

function requireAll<Item extends { readonly id: string }>(
  items: readonly Item[],
  ids: readonly string[],
  layer: ItemLayer,
): void {
  const present = new Set(items.map(({ id }) => id));
  for (const id of ids) {
    if (!present.has(id)) {
      throw new PlayCommandError(`Play ${layer} do not contain ${id}.`);
    }
  }
}

function removalInsertions<Item extends { readonly id: string }>(
  items: readonly Item[],
  ids: readonly string[],
): Insertion<Item>[] {
  const removing = new Set(ids);
  return items.flatMap((item, index) =>
    removing.has(item.id) ? [{ index, item }] : [],
  );
}

function removeAll<Item extends { readonly id: string }>(
  items: readonly Item[],
  ids: readonly string[],
  layer: ItemLayer,
): Item[] {
  requireAll(items, ids, layer);
  const removing = new Set(ids);
  return items.filter(({ id }) => !removing.has(id));
}

function replaceOne<Item extends { readonly id: string }>(
  items: readonly Item[],
  replacement: Item,
  layer: ItemLayer,
): { readonly items: Item[]; readonly previous: Item } {
  const previous = items.find(({ id }) => id === replacement.id);
  if (!previous) {
    throw new PlayCommandError(
      `Play ${layer} do not contain ${replacement.id}.`,
    );
  }
  return {
    items: items.map((item) =>
      item.id === replacement.id ? replacement : item,
    ),
    previous,
  };
}

/** Clearing an optional field drops the key so canonical hashes stay stable. */
function withOptional<Key extends string, Value>(
  play: PlayDocument,
  key: Key,
  value: Value | undefined,
): PlayDocument {
  const rest: Record<string, unknown> = { ...play };
  delete rest[key];
  return (value === undefined
    ? rest
    : { ...rest, [key]: value }) as unknown as PlayDocument;
}

function withList<Key extends "attachments" | "filmReferences", Item>(
  play: PlayDocument,
  key: Key,
  items: readonly Item[],
): PlayDocument {
  return withOptional(play, key, items.length === 0 ? undefined : [...items]);
}

interface PrimitiveStep {
  readonly document: PlayDocument;
  readonly inverse: PrimitivePlayCommand;
}

function applyPrimitive(
  play: PlayDocument,
  command: PrimitivePlayCommand,
): PrimitiveStep {
  switch (command.kind) {
    case "set-play-name": {
      const { autoName, ...rest } = play;
      return {
        document: {
          ...rest,
          name: command.name,
          ...(command.autoName === undefined
            ? {}
            : { autoName: command.autoName }),
        },
        inverse: {
          kind: "set-play-name",
          name: play.name,
          ...(autoName === undefined ? {} : { autoName }),
        },
      };
    }
    case "set-notes":
      return {
        document: { ...play, notes: command.notes },
        inverse: { kind: "set-notes", notes: play.notes },
      };
    case "set-tags":
      return {
        document: { ...play, tags: [...command.tags] },
        inverse: { kind: "set-tags", tags: [...play.tags] },
      };
    case "set-personnel-label":
      return {
        document: withOptional(play, "personnelLabel", command.personnelLabel),
        inverse: {
          kind: "set-personnel-label",
          ...(play.personnelLabel === undefined
            ? {}
            : { personnelLabel: play.personnelLabel }),
        },
      };
    case "set-play-type":
      return {
        document: withOptional(play, "playType", command.playType),
        inverse: {
          kind: "set-play-type",
          ...(play.playType === undefined ? {} : { playType: play.playType }),
        },
      };
    case "set-unit":
      return {
        document: { ...play, unit: command.unit },
        inverse: { kind: "set-unit", unit: play.unit },
      };
    case "set-field-profile":
      return {
        document: { ...play, fieldProfile: command.fieldProfile },
        inverse: { kind: "set-field-profile", fieldProfile: play.fieldProfile },
      };
    case "set-concept-source":
      return {
        document: withOptional(play, "conceptSource", command.conceptSource),
        inverse: {
          kind: "set-concept-source",
          ...(play.conceptSource === undefined
            ? {}
            : { conceptSource: play.conceptSource }),
        },
      };
    case "set-formation-source":
      return {
        document: withOptional(
          play,
          "formationSource",
          command.formationSource,
        ),
        inverse: {
          kind: "set-formation-source",
          ...(play.formationSource === undefined
            ? {}
            : { formationSource: play.formationSource }),
        },
      };
    case "set-defensive-call-source":
      return {
        document: withOptional(
          play,
          "defensiveCallSource",
          command.defensiveCallSource,
        ),
        inverse: {
          kind: "set-defensive-call-source",
          ...(play.defensiveCallSource === undefined
            ? {}
            : { defensiveCallSource: play.defensiveCallSource }),
        },
      };
    case "set-unit-calls":
      return {
        document: withOptional(play, "unitCalls", command.unitCalls),
        inverse: {
          kind: "set-unit-calls",
          ...(play.unitCalls === undefined
            ? {}
            : { unitCalls: play.unitCalls }),
        },
      };
    case "set-protection":
      return {
        document: withOptional(play, "protection", command.protection),
        inverse: {
          kind: "set-protection",
          ...(play.protection === undefined
            ? {}
            : { protection: play.protection }),
        },
      };
    case "insert-players":
      return {
        document: {
          ...play,
          players: insertAll(play.players, command.players, "players"),
        },
        inverse: {
          kind: "remove-players",
          playerIds: command.players.map(({ item }) => item.id),
        },
      };
    case "remove-players":
      return {
        document: {
          ...play,
          players: removeAll(play.players, command.playerIds, "players"),
        },
        inverse: {
          kind: "insert-players",
          players: removalInsertions(play.players, command.playerIds),
        },
      };
    case "move-players": {
      requireAll(
        play.players,
        command.moves.map(({ playerId }) => playerId),
        "players",
      );
      const positions = new Map(
        command.moves.map(({ playerId, position }) => [playerId, position]),
      );
      const movedIds = new Set(positions.keys());
      return {
        document: {
          ...play,
          players: play.players.map((player) => {
            const position = positions.get(player.id);
            return position ? { ...player, position } : player;
          }),
        },
        inverse: {
          kind: "move-players",
          moves: play.players.flatMap((player) =>
            movedIds.has(player.id)
              ? [{ playerId: player.id, position: player.position }]
              : [],
          ),
        },
      };
    }
    case "update-player": {
      const { items, previous } = replaceOne(
        play.players,
        command.player,
        "players",
      );
      return {
        document: { ...play, players: items },
        inverse: { kind: "update-player", player: previous },
      };
    }
    case "insert-paths":
      return {
        document: {
          ...play,
          paths: insertAll(play.paths, command.paths, "paths"),
        },
        inverse: {
          kind: "remove-paths",
          pathIds: command.paths.map(({ item }) => item.id),
        },
      };
    case "remove-paths":
      return {
        document: {
          ...play,
          paths: removeAll(play.paths, command.pathIds, "paths"),
        },
        inverse: {
          kind: "insert-paths",
          paths: removalInsertions(play.paths, command.pathIds),
        },
      };
    case "update-path": {
      const { items, previous } = replaceOne(play.paths, command.path, "paths");
      return {
        document: { ...play, paths: items },
        inverse: { kind: "update-path", path: previous },
      };
    }
    case "insert-labels":
      return {
        document: {
          ...play,
          labels: insertAll(play.labels, command.labels, "labels"),
        },
        inverse: {
          kind: "remove-labels",
          labelIds: command.labels.map(({ item }) => item.id),
        },
      };
    case "remove-labels":
      return {
        document: {
          ...play,
          labels: removeAll(play.labels, command.labelIds, "labels"),
        },
        inverse: {
          kind: "insert-labels",
          labels: removalInsertions(play.labels, command.labelIds),
        },
      };
    case "update-label": {
      const { items, previous } = replaceOne(
        play.labels,
        command.label,
        "labels",
      );
      return {
        document: { ...play, labels: items },
        inverse: { kind: "update-label", label: previous },
      };
    }
    case "insert-assignments":
      return {
        document: {
          ...play,
          assignments: insertAll(
            play.assignments,
            command.assignments,
            "assignments",
          ),
        },
        inverse: {
          kind: "remove-assignments",
          assignmentIds: command.assignments.map(({ item }) => item.id),
        },
      };
    case "remove-assignments":
      return {
        document: {
          ...play,
          assignments: removeAll(
            play.assignments,
            command.assignmentIds,
            "assignments",
          ),
        },
        inverse: {
          kind: "insert-assignments",
          assignments: removalInsertions(
            play.assignments,
            command.assignmentIds,
          ),
        },
      };
    case "update-assignment": {
      const { items, previous } = replaceOne(
        play.assignments,
        command.assignment,
        "assignments",
      );
      return {
        document: { ...play, assignments: items },
        inverse: { kind: "update-assignment", assignment: previous },
      };
    }
    case "insert-attachments":
      return {
        document: withList(
          play,
          "attachments",
          insertAll(play.attachments ?? [], command.attachments, "attachments"),
        ),
        inverse: {
          kind: "remove-attachments",
          attachmentIds: command.attachments.map(({ item }) => item.id),
        },
      };
    case "remove-attachments":
      return {
        document: withList(
          play,
          "attachments",
          removeAll(
            play.attachments ?? [],
            command.attachmentIds,
            "attachments",
          ),
        ),
        inverse: {
          kind: "insert-attachments",
          attachments: removalInsertions(
            play.attachments ?? [],
            command.attachmentIds,
          ),
        },
      };
    case "update-attachment": {
      const { items, previous } = replaceOne(
        play.attachments ?? [],
        command.attachment,
        "attachments",
      );
      return {
        document: withList(play, "attachments", items),
        inverse: { kind: "update-attachment", attachment: previous },
      };
    }
    case "insert-film-references":
      return {
        document: withList(
          play,
          "filmReferences",
          insertAll(
            play.filmReferences ?? [],
            command.filmReferences,
            "filmReferences",
          ),
        ),
        inverse: {
          kind: "remove-film-references",
          filmReferenceIds: command.filmReferences.map(({ item }) => item.id),
        },
      };
    case "remove-film-references":
      return {
        document: withList(
          play,
          "filmReferences",
          removeAll(
            play.filmReferences ?? [],
            command.filmReferenceIds,
            "filmReferences",
          ),
        ),
        inverse: {
          kind: "insert-film-references",
          filmReferences: removalInsertions(
            play.filmReferences ?? [],
            command.filmReferenceIds,
          ),
        },
      };
    case "update-film-reference": {
      const { items, previous } = replaceOne(
        play.filmReferences ?? [],
        command.filmReference,
        "filmReferences",
      );
      return {
        document: withList(play, "filmReferences", items),
        inverse: { kind: "update-film-reference", filmReference: previous },
      };
    }
    case "mirror-play":
      return {
        document: mirrorPlay(play),
        inverse: { kind: "mirror-play" },
      };
  }
}

export interface PlayCommandStep {
  readonly document: PlayDocument;
  readonly inverse: PlayCommand;
}

/**
 * Applies one command and returns the inverse computed against the Play as it
 * stood before the edit, so a single traversal produces both undo directions.
 * Intermediate batch states are not validated; only the finished Play is.
 *
 * The finished Play is also held between the sidelines: whatever a command
 * did to a line — spotted the ball, reapplied a set, propagated a route,
 * narrowed the field — no break or bend on it is left past the paint. The
 * inverse restores the Play as it stood, which was already held.
 */
export function applyPlayCommandWithInverse(
  play: PlayDocument,
  command: PlayCommand,
): PlayCommandStep {
  if (command.kind !== "batch") {
    const step = applyPrimitive(play, command);
    return {
      document: playDocumentSchema.parse(
        holdPathsInsideSidelines(step.document),
      ),
      inverse: step.inverse,
    };
  }

  let document = play;
  const inverses: PrimitivePlayCommand[] = [];
  for (const primitive of command.commands) {
    const step = applyPrimitive(document, primitive);
    document = step.document;
    inverses.unshift(step.inverse);
  }
  return {
    document: playDocumentSchema.parse(holdPathsInsideSidelines(document)),
    inverse: {
      kind: "batch",
      ...(command.label === undefined ? {} : { label: command.label }),
      commands: inverses,
    },
  };
}

export function applyPlayCommand(
  play: PlayDocument,
  command: PlayCommand,
): PlayDocument {
  return applyPlayCommandWithInverse(play, command).document;
}

export function invertPlayCommand(
  play: PlayDocument,
  command: PlayCommand,
): PlayCommand {
  return applyPlayCommandWithInverse(play, command).inverse;
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? one : many;
}

/** Names the edit the way the Coach would describe it in an Undo control. */
export function describePlayCommand(command: PlayCommand): string {
  switch (command.kind) {
    case "set-play-name":
      return "Rename Play";
    case "set-notes":
      return "Edit Play notes";
    case "set-tags":
      return "Edit Play tags";
    case "set-personnel-label":
      return "Edit Personnel Label";
    case "set-play-type":
      return "Change Play Type";
    case "set-unit":
      return "Change unit";
    case "set-field-profile":
      return "Change Field Profile";
    case "set-concept-source":
      return "Change Concept source";
    case "set-formation-source":
      return "Change Formation source";
    case "set-defensive-call-source":
      return "Change defensive call source";
    case "set-unit-calls":
      return "Change the coverage";
    case "set-protection":
      return "Change the protection";
    case "insert-players":
      return plural(command.players.length, "Add Player", "Add Players");
    case "remove-players":
      return plural(
        command.playerIds.length,
        "Delete Player",
        "Delete Players",
      );
    case "move-players":
      return plural(command.moves.length, "Move Player", "Move Players");
    case "update-player":
      return "Edit Player";
    case "insert-paths":
      return plural(command.paths.length, "Add route", "Add routes");
    case "remove-paths":
      return plural(command.pathIds.length, "Delete route", "Delete routes");
    case "update-path":
      return "Edit route";
    case "insert-labels":
      return plural(command.labels.length, "Add label", "Add labels");
    case "remove-labels":
      return plural(command.labelIds.length, "Delete label", "Delete labels");
    case "update-label":
      return "Edit label";
    case "insert-assignments":
      return plural(
        command.assignments.length,
        "Add Assignment",
        "Add Assignments",
      );
    case "remove-assignments":
      return plural(
        command.assignmentIds.length,
        "Delete Assignment",
        "Delete Assignments",
      );
    case "update-assignment":
      return "Edit Assignment";
    case "insert-attachments":
      return plural(
        command.attachments.length,
        "Attach image",
        "Attach images",
      );
    case "remove-attachments":
      return plural(
        command.attachmentIds.length,
        "Remove image",
        "Remove images",
      );
    case "update-attachment":
      return "Edit image caption";
    case "insert-film-references":
      return plural(
        command.filmReferences.length,
        "Add Film Reference",
        "Add Film References",
      );
    case "remove-film-references":
      return plural(
        command.filmReferenceIds.length,
        "Remove Film Reference",
        "Remove Film References",
      );
    case "update-film-reference":
      return "Edit Film Reference";
    case "mirror-play":
      return "Mirror Play";
    case "batch":
      return command.label ?? "Edit Play";
  }
}

/**
 * Consecutive edits to one text field coalesce into a single undo entry. Only
 * whole-value overwrites carry a key, because merging them keeps the latest
 * forward command and the earliest inverse.
 */
export function playCommandCoalesceKey(
  command: PlayCommand,
): string | undefined {
  switch (command.kind) {
    case "set-play-name":
      return "play-name";
    case "set-notes":
      return "play-notes";
    case "set-personnel-label":
      return "personnel-label";
    case "update-player":
      return `player:${command.player.id}`;
    case "update-path":
      return `path:${command.path.id}`;
    case "update-label":
      return `label:${command.label.id}`;
    case "update-assignment":
      return `assignment:${command.assignment.id}`;
    case "update-attachment":
      return `attachment:${command.attachment.id}`;
    case "update-film-reference":
      return `film:${command.filmReference.id}`;
    default:
      return undefined;
  }
}

function actionTargets(action: Assignment["actions"][number]): {
  readonly pathId?: string;
  readonly playerId?: string;
} {
  const target = "target" in action ? action.target : undefined;
  const pathId =
    action.kind === "movement"
      ? action.pathId
      : target?.kind === "path"
        ? target.pathId
        : undefined;
  return {
    ...(pathId === undefined ? {} : { pathId }),
    ...(target?.kind === "player" ? { playerId: target.playerId } : {}),
  };
}

/**
 * The Assignment a route is the movement of. ADR 0011 gives the Coach's
 * wording to the man rather than to the line, so which line it is about is
 * read back through the movement action naming it — that is what lets one
 * man carry different words for his route and for his alternate.
 */
export function assignmentForPath(
  play: PlayDocument,
  pathId: string,
): Assignment | undefined {
  return play.assignments.find((assignment) =>
    assignment.actions.some(
      (action) => action.kind === "movement" && action.pathId === pathId,
    ),
  );
}

/** The name of the call a line was drawn as, off whichever catalogue it is. */
const callNameOf = (key: string): string | undefined =>
  routeCallName(key) ?? linePresetByKey(key)?.name;

/**
 * A line's words that are its call's own name — BOOT RIGHT on a boot right —
 * turned over with it, as the other side's call's name in the case they were
 * written in. Without this the field would read right over a boot going
 * left, and the next quick call would keep the stale name as the Coach's.
 * Undefined when the line's call is the same either way, or its words are
 * the Coach's own, which are never touched. `path` is the line as it stood
 * before it was turned over.
 */
export function turnedOverCallWords(
  play: PlayDocument,
  path: { readonly id: string; readonly preset?: string | undefined },
): Assignment | undefined {
  if (path.preset === undefined) return undefined;
  const turned = mirroredCallKey(path.preset);
  if (turned === path.preset) return undefined;
  const was = callNameOf(path.preset);
  const now = callNameOf(turned);
  const assignment = assignmentForPath(play, path.id);
  if (!was || !now || !assignment) return undefined;
  if (assignment.text.trim().toUpperCase() !== was.toUpperCase()) {
    return undefined;
  }
  // The two names differ only in the side, so turning the words keeps the
  // case they were written in.
  const words = flipStrengthWords(assignment.text);
  const text =
    words.trim().toUpperCase() === now.toUpperCase()
      ? words
      : now.toUpperCase();
  return { ...assignment, text };
}

/**
 * Every call's words on the given lines, turned over with them, once each
 * however many of the lines they name.
 */
export function turnedOverCallAssignments(
  play: PlayDocument,
  paths: readonly {
    readonly id: string;
    readonly preset?: string | undefined;
  }[],
): readonly Assignment[] {
  const turned = new Map<string, Assignment>();
  for (const path of paths) {
    const assignment = turnedOverCallWords(play, path);
    if (assignment && !turned.has(assignment.id)) {
      turned.set(assignment.id, assignment);
    }
  }
  return [...turned.values()];
}

/**
 * The whole Play mirrored: its geometry, each call that names its side, and
 * the words those calls wrote. Mirroring twice gives back the same Play.
 */
function mirrorPlay(play: PlayDocument): PlayDocument {
  const mirrored = mirrorPlayGeometry(play);
  const turned = new Map(
    turnedOverCallAssignments(play, play.paths).map((assignment) => [
      assignment.id,
      assignment,
    ]),
  );
  if (turned.size === 0) return mirrored;
  return {
    ...mirrored,
    assignments: mirrored.assignments.map(
      (assignment) => turned.get(assignment.id) ?? assignment,
    ),
  };
}

/**
 * Removing Players or routes leaves other Assignments pointing at them. Those
 * Assignments lose only the actions that dangle, and disappear entirely when
 * nothing the Coach wrote is left, or when what he wrote named lines that
 * are all gone.
 */
function dependentCleanup(
  play: PlayDocument,
  removedPlayerIds: ReadonlySet<string>,
  removedPathIds: ReadonlySet<string>,
  /** Labels going in their own right, merged so none is removed twice. */
  removedLabelIds: ReadonlySet<string> = new Set(),
  /** Assignments going in their own right, with no line left to name. */
  removedAssignmentIds: ReadonlySet<string> = new Set(),
): PrimitivePlayCommand[] {
  // Conditional coaching loses its line and words when the player it names
  // leaves the play. Ordinary freeform coaching keeps its existing cleanup.
  const lostReads = play.assignments.filter(
    (assignment) =>
      assignment.actions.some(
        (action) =>
          (action.kind === "read" || action.kind === "plaster") &&
          action.target?.kind === "player" &&
          removedPlayerIds.has(action.target.playerId),
      ) ||
      (assignment.actions.some((action) => action.kind === "plaster") &&
        assignment.actions.some(
          (action) =>
            action.kind === "movement" && removedPathIds.has(action.pathId),
        )),
  );
  removedAssignmentIds = new Set([
    ...removedAssignmentIds,
    ...lostReads.map((assignment) => assignment.id),
  ]);
  removedPathIds = new Set([
    ...removedPathIds,
    ...lostReads.flatMap((assignment) =>
      assignment.actions.flatMap((action) =>
        action.kind === "movement" ? [action.pathId] : [],
      ),
    ),
  ]);
  const labelIds = play.labels
    .filter(
      ({ binding, id }) =>
        removedLabelIds.has(id) ||
        (binding && removedPathIds.has(binding.pathId)),
    )
    .map(({ id }) => id);

  const assignmentIds: string[] = [];
  const updates: Assignment[] = [];
  for (const assignment of play.assignments) {
    if (
      removedPlayerIds.has(assignment.playerId) ||
      removedAssignmentIds.has(assignment.id)
    ) {
      assignmentIds.push(assignment.id);
      continue;
    }
    const actions = assignment.actions.filter((action) => {
      const { pathId, playerId } = actionTargets(action);
      return !(
        (pathId !== undefined && removedPathIds.has(pathId)) ||
        (playerId !== undefined && removedPlayerIds.has(playerId))
      );
    });
    if (actions.length === assignment.actions.length) continue;
    // Words that named a line are that line's name (issue #160): when every
    // line they were about goes, they go too, or the man keeps a route name
    // for a route he no longer runs.
    const namedRemovedLine = assignment.actions.some(
      (action) =>
        action.kind === "movement" && removedPathIds.has(action.pathId),
    );
    if (
      actions.length === 0 &&
      (namedRemovedLine || assignment.text.trim().length === 0)
    ) {
      assignmentIds.push(assignment.id);
    } else {
      updates.push({ ...assignment, actions });
    }
  }

  // A deleted man leaves his slot empty — in the set, and in the call.
  const kept = (bindings: readonly FormationSlotBinding[]) =>
    bindings.filter(({ playerId }) => !removedPlayerIds.has(playerId));
  const formationSlots = kept(play.formationSource?.slotBindings ?? []);
  const formationSource =
    play.formationSource &&
    formationSlots.length !== play.formationSource.slotBindings.length
      ? [
          {
            kind: "set-formation-source" as const,
            formationSource: {
              ...play.formationSource,
              slotBindings: formationSlots,
            },
          },
        ]
      : [];
  const callSlots = kept(play.defensiveCallSource?.slotBindings ?? []);
  const defensiveCallSource =
    play.defensiveCallSource &&
    callSlots.length !== play.defensiveCallSource.slotBindings.length
      ? [
          {
            kind: "set-defensive-call-source" as const,
            defensiveCallSource: {
              ...play.defensiveCallSource,
              slotBindings: callSlots,
            },
          },
        ]
      : [];

  return [
    ...formationSource,
    ...defensiveCallSource,
    ...(labelIds.length > 0
      ? [{ kind: "remove-labels" as const, labelIds }]
      : []),
    ...updates.map((assignment) => ({
      kind: "update-assignment" as const,
      assignment,
    })),
    ...(assignmentIds.length > 0
      ? [{ kind: "remove-assignments" as const, assignmentIds }]
      : []),
    ...(removedPathIds.size > 0
      ? [{ kind: "remove-paths" as const, pathIds: [...removedPathIds] }]
      : []),
    ...(removedPlayerIds.size > 0
      ? [{ kind: "remove-players" as const, playerIds: [...removedPlayerIds] }]
      : []),
  ];
}

/**
 * Deleting Players also deletes the routes, Assignments, and bound labels that
 * depend on them, as one undoable step.
 */
export function deletePlayersCommand(
  play: PlayDocument,
  playerIds: readonly string[],
): BatchPlayCommand {
  requireAll(play.players, playerIds, "players");
  const removedPlayerIds = new Set(playerIds);
  const removedPathIds = new Set(
    play.paths
      .filter(({ playerId }) => removedPlayerIds.has(playerId))
      .map(({ id }) => id),
  );
  return {
    kind: "batch",
    label: plural(playerIds.length, "Delete Player", "Delete Players"),
    commands: dependentCleanup(play, removedPlayerIds, removedPathIds),
  };
}

/** Deleting routes also releases the labels and Assignment actions on them. */
export function deletePathsCommand(
  play: PlayDocument,
  pathIds: readonly string[],
): BatchPlayCommand {
  requireAll(play.paths, pathIds, "paths");
  return {
    kind: "batch",
    label: plural(pathIds.length, "Delete route", "Delete routes"),
    commands: dependentCleanup(play, new Set(), new Set(pathIds)),
  };
}

const layerLabels: Record<PlayLayer, string> = {
  players: "Clear Players",
  paths: "Clear routes",
  labels: "Clear labels",
  assignments: "Clear Assignments",
};

/** An absent optional field is only equal to another absent one. */
function sameValue(left: unknown, right: unknown): boolean {
  if (left === undefined || right === undefined) return left === right;
  return canonicalStringify(left) === canonicalStringify(right);
}

interface LayerOps<Item extends { readonly id: string }> {
  readonly remove: (ids: string[]) => PrimitivePlayCommand;
  readonly insert: (insertions: Insertion<Item>[]) => PrimitivePlayCommand;
  readonly update: (item: Item) => PrimitivePlayCommand;
}

/**
 * Expresses one layer's difference. When the items both Plays keep no longer
 * appear in the same relative order, the layer is replaced wholesale rather
 * than guessing at a move script.
 */
function diffLayer<Item extends { readonly id: string }>(
  from: readonly Item[],
  to: readonly Item[],
  ops: LayerOps<Item>,
): PrimitivePlayCommand[] {
  const fromById = new Map(from.map((item) => [item.id, item]));
  const toIds = new Set(to.map(({ id }) => id));
  const keptFrom = from.filter(({ id }) => toIds.has(id)).map(({ id }) => id);
  const keptTo = to.filter(({ id }) => fromById.has(id)).map(({ id }) => id);
  const insertionsFor = (items: readonly Item[]): Insertion<Item>[] =>
    items.map((item) => ({ index: to.indexOf(item), item }));

  if (!sameValue(keptFrom, keptTo)) {
    return [
      ...(from.length > 0 ? [ops.remove(from.map(({ id }) => id))] : []),
      ...(to.length > 0 ? [ops.insert(insertionsFor(to))] : []),
    ];
  }

  const removed = from.filter(({ id }) => !toIds.has(id)).map(({ id }) => id);
  const added = to.filter(({ id }) => !fromById.has(id));
  const changed = to.filter((item) => {
    const previous = fromById.get(item.id);
    return previous !== undefined && !sameValue(previous, item);
  });

  return [
    ...(removed.length > 0 ? [ops.remove(removed)] : []),
    ...changed.map((item) => ops.update(item)),
    ...(added.length > 0 ? [ops.insert(insertionsFor(added))] : []),
  ];
}

/**
 * Expresses the whole difference between two versions of one Play as ordinary
 * commands, so restoring a named version or an immutable revision lands as a
 * single undoable entry instead of an out-of-band document replacement.
 */
export function diffPlayDocuments(
  from: PlayDocument,
  to: PlayDocument,
  label?: string,
): BatchPlayCommand {
  if (from.id !== to.id || from.playbookId !== to.playbookId) {
    throw new PlayCommandError(
      "Only two versions of the same Play can be compared.",
    );
  }

  const commands: PrimitivePlayCommand[] = [];
  if (from.name !== to.name || from.autoName !== to.autoName) {
    commands.push({
      kind: "set-play-name",
      name: to.name,
      ...(to.autoName === undefined ? {} : { autoName: to.autoName }),
    });
  }
  if (from.unit !== to.unit) commands.push({ kind: "set-unit", unit: to.unit });
  if (from.notes !== to.notes)
    commands.push({ kind: "set-notes", notes: to.notes });
  if (!sameValue(from.tags, to.tags)) {
    commands.push({ kind: "set-tags", tags: [...to.tags] });
  }
  if (!sameValue(from.personnelLabel, to.personnelLabel)) {
    commands.push({
      kind: "set-personnel-label",
      ...(to.personnelLabel === undefined
        ? {}
        : { personnelLabel: to.personnelLabel }),
    });
  }
  if (!sameValue(from.playType, to.playType)) {
    commands.push({
      kind: "set-play-type",
      ...(to.playType === undefined ? {} : { playType: to.playType }),
    });
  }
  if (!sameValue(from.fieldProfile, to.fieldProfile)) {
    commands.push({ kind: "set-field-profile", fieldProfile: to.fieldProfile });
  }
  if (!sameValue(from.conceptSource, to.conceptSource)) {
    commands.push({
      kind: "set-concept-source",
      ...(to.conceptSource === undefined
        ? {}
        : { conceptSource: to.conceptSource }),
    });
  }
  if (!sameValue(from.formationSource, to.formationSource)) {
    commands.push({
      kind: "set-formation-source",
      ...(to.formationSource === undefined
        ? {}
        : { formationSource: to.formationSource }),
    });
  }
  if (!sameValue(from.defensiveCallSource, to.defensiveCallSource)) {
    commands.push({
      kind: "set-defensive-call-source",
      ...(to.defensiveCallSource === undefined
        ? {}
        : { defensiveCallSource: to.defensiveCallSource }),
    });
  }

  if (!sameValue(from.unitCalls, to.unitCalls)) {
    commands.push({
      kind: "set-unit-calls",
      ...(to.unitCalls === undefined ? {} : { unitCalls: to.unitCalls }),
    });
  }
  if (!sameValue(from.protection, to.protection)) {
    commands.push({
      kind: "set-protection",
      ...(to.protection === undefined ? {} : { protection: to.protection }),
    });
  }

  // Only the finished Play is validated, so each layer's difference is
  // independent and the batch undoes as one step.
  commands.push(
    ...diffLayer(from.assignments, to.assignments, {
      remove: (assignmentIds) => ({
        kind: "remove-assignments",
        assignmentIds,
      }),
      insert: (assignments) => ({ kind: "insert-assignments", assignments }),
      update: (assignment) => ({ kind: "update-assignment", assignment }),
    }),
    ...diffLayer(from.labels, to.labels, {
      remove: (labelIds) => ({ kind: "remove-labels", labelIds }),
      insert: (labels) => ({ kind: "insert-labels", labels }),
      update: (label) => ({ kind: "update-label", label }),
    }),
    ...diffLayer(from.paths, to.paths, {
      remove: (pathIds) => ({ kind: "remove-paths", pathIds }),
      insert: (paths) => ({ kind: "insert-paths", paths }),
      update: (path) => ({ kind: "update-path", path }),
    }),
    ...diffLayer(from.players, to.players, {
      remove: (playerIds) => ({ kind: "remove-players", playerIds }),
      insert: (players) => ({ kind: "insert-players", players }),
      update: (player) => ({ kind: "update-player", player }),
    }),
    ...diffLayer(from.attachments ?? [], to.attachments ?? [], {
      remove: (attachmentIds) => ({
        kind: "remove-attachments",
        attachmentIds,
      }),
      insert: (attachments) => ({ kind: "insert-attachments", attachments }),
      update: (attachment) => ({ kind: "update-attachment", attachment }),
    }),
    ...diffLayer(from.filmReferences ?? [], to.filmReferences ?? [], {
      remove: (filmReferenceIds) => ({
        kind: "remove-film-references",
        filmReferenceIds,
      }),
      insert: (filmReferences) => ({
        kind: "insert-film-references",
        filmReferences,
      }),
      update: (filmReference) => ({
        kind: "update-film-reference",
        filmReference,
      }),
    }),
  );

  return {
    kind: "batch",
    ...(label === undefined ? {} : { label }),
    commands,
  };
}

/** Clearing one layer is an ordinary undoable transaction, not a reset. */
export function clearPlayLayerCommand(
  play: PlayDocument,
  layer: PlayLayer,
): BatchPlayCommand {
  const label = layerLabels[layer];
  switch (layer) {
    case "players":
      return {
        ...deletePlayersCommand(
          play,
          play.players.map(({ id }) => id),
        ),
        label,
      };
    case "paths":
      return {
        ...deletePathsCommand(
          play,
          play.paths.map(({ id }) => id),
        ),
        label,
      };
    case "labels":
      return {
        kind: "batch",
        label,
        commands: [
          { kind: "remove-labels", labelIds: play.labels.map(({ id }) => id) },
        ],
      };
    case "assignments":
      return {
        kind: "batch",
        label,
        commands: [
          {
            kind: "remove-assignments",
            assignmentIds: play.assignments.map(({ id }) => id),
          },
        ],
      };
  }
}

/**
 * The erasures the original offers. Two of them are what a Coach reaches for
 * daily: Routes takes the concept off and Coverage takes the call off, both
 * leaving their players standing, so the next concept is drawn from the same
 * formation without setting it again. Players is the tool rail's own (ADR
 * 0077): every man on either side, his lines with him, the notes left where
 * they are, so the next set is put on an empty field.
 */
export const playErasures = Object.freeze([
  "offensive-lines",
  "defensive-lines",
  "lines",
  "players",
  "offense",
  "defense",
  "text",
  "field",
] as const);

export type PlayErasure = (typeof playErasures)[number];

const erasureLabels: Record<PlayErasure, string> = {
  "offensive-lines": "Clear offensive routes",
  "defensive-lines": "Clear defensive assignments",
  lines: "Clear every line",
  players: "Clear every player",
  offense: "Clear offense",
  defense: "Clear defense",
  text: "Clear text",
  field: "Clear the whole field",
};

/**
 * Which side of the ball a line belongs to. The man running it decides,
 * because that is what a Coach sees when he looks at the field. A line with
 * no man left on it is read off the drawing: a drop, a blitz, or a stunt is
 * the call, and everything else is the concept.
 */
export function lineSideOfBall(
  play: PlayDocument,
  path: PlayDocument["paths"][number],
): "offense" | "defense" {
  const owner = play.players.find(({ id }) => id === path.playerId);
  if (owner) return owner.unit;
  return defensiveLineKinds.has(path.kind) ? "defense" : "offense";
}

/**
 * A label with no side of its own is offensive, matching the original: the
 * concept is what a Coach annotates without thinking about it, and the
 * defensive notes are the ones he marks deliberately.
 */
export function labelSideOfBall(
  label: PlayDocument["labels"][number],
): "offense" | "defense" {
  return label.unit ?? "offense";
}

interface ErasureTargets {
  readonly playerIds: ReadonlySet<string>;
  readonly pathIds: ReadonlySet<string>;
  readonly labelIds: ReadonlySet<string>;
}

const NOTHING: ReadonlySet<string> = new Set();

function idsOf(
  entities: readonly { readonly id: string }[],
): ReadonlySet<string> {
  return new Set(entities.map(({ id }) => id));
}

/**
 * What each erasure takes in its own right. Everything that merely depends on
 * these — a label pinned to a route, an Assignment naming a Player — follows
 * through the same cleanup that an ordinary delete uses.
 */
function erasureTargets(
  play: PlayDocument,
  erasure: PlayErasure,
): ErasureTargets {
  const players = (unit: "offense" | "defense"): ReadonlySet<string> =>
    idsOf(play.players.filter((player) => player.unit === unit));
  const lines = (side: "offense" | "defense"): ReadonlySet<string> =>
    idsOf(play.paths.filter((path) => lineSideOfBall(play, path) === side));
  const labels = (side: "offense" | "defense"): ReadonlySet<string> =>
    idsOf(play.labels.filter((label) => labelSideOfBall(label) === side));

  switch (erasure) {
    case "offensive-lines":
      return {
        playerIds: NOTHING,
        pathIds: lines("offense"),
        labelIds: NOTHING,
      };
    case "defensive-lines":
      return {
        playerIds: NOTHING,
        pathIds: lines("defense"),
        labelIds: NOTHING,
      };
    case "lines":
      return {
        playerIds: NOTHING,
        pathIds: idsOf(play.paths),
        labelIds: NOTHING,
      };
    case "players":
      return {
        playerIds: idsOf(play.players),
        pathIds: NOTHING,
        labelIds: NOTHING,
      };
    case "offense":
      return {
        playerIds: players("offense"),
        pathIds: NOTHING,
        labelIds: labels("offense"),
      };
    case "defense":
      return {
        playerIds: players("defense"),
        pathIds: NOTHING,
        labelIds: labels("defense"),
      };
    case "text":
      return {
        playerIds: NOTHING,
        pathIds: NOTHING,
        labelIds: idsOf(play.labels),
      };
    case "field":
      return {
        playerIds: idsOf(play.players),
        pathIds: idsOf(play.paths),
        labelIds: idsOf(play.labels),
      };
  }
}

/**
 * Clearing part of a Play is an ordinary undoable transaction, not a reset.
 * An erasure that would take nothing is no command at all, so the button
 * offering it can be greyed from the same answer that would have run it —
 * a Clear never looks dead and still takes a click, nor the reverse.
 */
export function playErasureCommand(
  play: PlayDocument,
  erasure: PlayErasure,
): BatchPlayCommand | undefined {
  const targets = erasureTargets(play, erasure);
  const stale = staleCallNames(play, erasure);
  if (
    targets.playerIds.size === 0 &&
    targets.pathIds.size === 0 &&
    targets.labelIds.size === 0 &&
    stale.size === 0
  ) {
    return undefined;
  }
  // Removing a Player takes his lines with him, so they join the same set
  // rather than arriving as a second removal of the same route.
  const pathIds = new Set(targets.pathIds);
  for (const path of play.paths) {
    if (targets.playerIds.has(path.playerId)) pathIds.add(path.id);
  }
  return {
    kind: "batch",
    label: erasureLabels[erasure],
    commands: dependentCleanup(
      play,
      targets.playerIds,
      pathIds,
      targets.labelIds,
      stale,
    ),
  };
}

/**
 * The words a call writes, as against the Coach's own: any job a stock
 * concept hands out, or a route's name off the tree. Read once, when first
 * asked, so the concepts are drawn before they are read.
 */
let stockCallWords: ReadonlySet<string> | undefined;
function isStockCallName(text: string): boolean {
  stockCallWords ??= new Set([
    ...stockConcepts.flatMap(({ assignments }) => assignments),
    ...routePresetNames.map(({ name }) => name.toUpperCase()),
  ]);
  return stockCallWords.has(text.trim().toUpperCase());
}

/**
 * A call's name with nothing drawn under it, on the side whose lines this
 * erasure takes. Before ADR 0064 a Clear took the lines and left each name
 * standing on the roster, and a Play stored then still reads `X: DIG` over
 * a man with no route (issue #153). The name was the line's, so it goes now
 * as it would have with the line. Words that are the Coach's own are never
 * touched: the roster says they have no line, and he decides.
 */
function staleCallNames(
  play: PlayDocument,
  erasure: PlayErasure,
): ReadonlySet<string> {
  const sides: readonly ("offense" | "defense")[] =
    erasure === "offensive-lines"
      ? ["offense"]
      : erasure === "defensive-lines"
        ? ["defense"]
        : erasure === "lines"
          ? ["offense", "defense"]
          : [];
  if (sides.length === 0) return NOTHING;
  const unitOf = new Map(play.players.map(({ id, unit }) => [id, unit]));
  return idsOf(
    play.assignments.filter((assignment) => {
      const unit = unitOf.get(assignment.playerId);
      return (
        unit !== undefined &&
        sides.includes(unit) &&
        assignment.actions.length === 0 &&
        isStockCallName(assignment.text)
      );
    }),
  );
}
