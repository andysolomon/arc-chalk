/**
 * Properties of "Combine manually" in the Conflict Inbox, checked by
 * generating two versions of one Play and a set of picks, then running the
 * real `combinePlayDocuments` on them. `combine.property.test.ts` runs them in
 * the suite, and the formal-chalk claim `combine-keeps-play-whole` runs them
 * with a fixed seed and reports each one.
 *
 * Both versions are made the way the app makes them: from a stored Play, by
 * the editor's own commands (`applyPlayCommand`, `deletePathsCommand`,
 * `deletePlayersCommand`), so every input is a Play the Coach could have.
 */
import {
  applyPlayCommand,
  deletePathsCommand,
  deletePlayersCommand,
  playDocumentSchema,
  type Assignment,
  type MovementPath,
  type PlayCommand,
  type PlayDocument,
  type TextLabel,
} from "@chalk/domain";
import { combinePlayDocuments, type CombinePicks } from "@chalk/sync";
import {
  defensiveCoverThreePlay,
  offensiveStickThunderPlay,
} from "@chalk/test-fixtures";
import * as fc from "fast-check";

export { fc };

const STARTS = {
  "Stick — Thunder": offensiveStickThunderPlay,
  "Cover 3 — Nickel Fire": defensiveCoverThreePlay,
} as const;

/** One thing the Coach does to a Play on one device. Indexes wrap. */
export type Edit =
  | { readonly kind: "add man"; readonly man: number; readonly shift: number }
  | { readonly kind: "add route"; readonly man: number; readonly shape: number }
  | {
      readonly kind: "add note";
      readonly route: number | null;
      readonly text: string;
    }
  | {
      readonly kind: "add assignment";
      readonly man: number;
      readonly text: string;
      readonly onRoute: boolean;
      readonly target: number | null;
    }
  | { readonly kind: "bend route"; readonly route: number; readonly by: number }
  | {
      readonly kind: "reword note";
      readonly note: number;
      readonly text: string;
    }
  | {
      readonly kind: "reword assignment";
      readonly assignment: number;
      readonly text: string;
    }
  | { readonly kind: "delete route"; readonly route: number }
  | { readonly kind: "delete man"; readonly man: number }
  | { readonly kind: "delete note"; readonly note: number };

export interface Case {
  readonly start: keyof typeof STARTS;
  /** Edits made before the two devices went apart. */
  readonly shared: readonly Edit[];
  readonly thisDevice: readonly Edit[];
  readonly otherDevice: readonly Edit[];
  /** "local" keeps this device's version as the base, as the Inbox's first card does. */
  readonly base: "local" | "remote";
  /** One flag per item of the other version, in its order: picked or not. */
  readonly pick: {
    readonly players: readonly boolean[];
    readonly paths: readonly boolean[];
    readonly labels: readonly boolean[];
    readonly assignments: readonly boolean[];
  };
}

const at = <T>(items: readonly T[], index: number): T | undefined =>
  items.length === 0 ? undefined : items[index % items.length];

/** Applies one edit with the editor's commands. Ids carry the device, as random ids would keep them apart. */
function edit(
  play: PlayDocument,
  change: Edit,
  device: string,
  serial: number,
): PlayDocument {
  const id = (prefix: string) => `${prefix}_${device}_${serial}`;
  const run = (command: PlayCommand) => applyPlayCommand(play, command);
  switch (change.kind) {
    case "add man": {
      const like = at(play.players, change.man);
      if (!like) return play;
      return run({
        kind: "insert-players",
        players: [
          {
            index: play.players.length,
            item: {
              ...structuredClone(like),
              id: id("player"),
              position: {
                ...like.position,
                lateralYards: like.position.lateralYards + change.shift,
              },
            },
          },
        ],
      });
    }
    case "add route": {
      const man = at(play.players, change.man);
      const shape = at(STARTS["Stick — Thunder"].paths, change.shape);
      if (!man || !shape) return play;
      const route: MovementPath = {
        ...structuredClone(shape),
        id: id("path"),
        playerId: man.id,
      };
      return run({
        kind: "insert-paths",
        paths: [{ index: play.paths.length, item: route }],
      });
    }
    case "add note": {
      const route =
        change.route === null ? undefined : at(play.paths, change.route);
      const note: TextLabel = {
        id: id("label"),
        position: { lateralYards: 0, depthYards: 5 },
        text: change.text,
        color: "ink",
        size: 12,
        box: "none",
        boxColor: "ink",
        ...(route
          ? {
              binding: {
                pathId: route.id,
                segmentIndex: 0,
                progress: 0.5,
                offset: { lateralYards: 0, depthYards: 0 },
              },
            }
          : {}),
      };
      return run({
        kind: "insert-labels",
        labels: [{ index: play.labels.length, item: note }],
      });
    }
    case "add assignment": {
      const man = at(play.players, change.man);
      if (!man) return play;
      const route = change.onRoute
        ? play.paths.find((path) => path.playerId === man.id)
        : undefined;
      const other =
        change.target === null ? undefined : at(play.paths, change.target);
      const actions: Assignment["actions"] = [
        ...(route
          ? [
              {
                id: id("action_run"),
                kind: "movement" as const,
                pathId: route.id,
              },
            ]
          : []),
        ...(other
          ? [
              {
                id: id("action_cover"),
                kind: "coverage" as const,
                target: { kind: "path" as const, pathId: other.id },
              },
            ]
          : []),
      ];
      const assignment: Assignment = {
        id: id("assignment"),
        playerId: man.id,
        text: change.text,
        actions,
      };
      if (!assignment.text.trim() && actions.length === 0) return play;
      return run({
        kind: "insert-assignments",
        assignments: [{ index: play.assignments.length, item: assignment }],
      });
    }
    case "bend route": {
      const route = at(play.paths, change.route);
      if (!route) return play;
      const last = route.points.length - 1;
      return run({
        kind: "update-path",
        path: {
          ...route,
          points: route.points.map((point, index) =>
            index === last
              ? { ...point, depthYards: point.depthYards + change.by }
              : point,
          ),
        },
      });
    }
    case "reword note": {
      const note = at(play.labels, change.note);
      if (!note) return play;
      return run({
        kind: "update-label",
        label: { ...note, text: change.text },
      });
    }
    case "reword assignment": {
      const assignment = at(play.assignments, change.assignment);
      if (!assignment) return play;
      if (!change.text.trim() && assignment.actions.length === 0) return play;
      return run({
        kind: "update-assignment",
        assignment: { ...assignment, text: change.text },
      });
    }
    case "delete route": {
      const route = at(play.paths, change.route);
      return route ? run(deletePathsCommand(play, [route.id])) : play;
    }
    case "delete man": {
      const man = at(play.players, change.man);
      return man ? run(deletePlayersCommand(play, [man.id])) : play;
    }
    case "delete note": {
      const note = at(play.labels, change.note);
      return note ? run({ kind: "remove-labels", labelIds: [note.id] }) : play;
    }
  }
}

const editAll = (
  play: PlayDocument,
  edits: readonly Edit[],
  device: string,
): PlayDocument =>
  edits.reduce(
    (doc, change, serial) => edit(doc, change, device, serial),
    play,
  );

export interface Built {
  readonly base: PlayDocument;
  readonly donor: PlayDocument;
  readonly picks: CombinePicks;
  readonly combined: PlayDocument;
}

/** This device's and the other device's version of one Play, made with the editor's commands. */
export function versions(
  input: Pick<Case, "start" | "shared" | "thisDevice" | "otherDevice">,
): { readonly local: PlayDocument; readonly remote: PlayDocument } {
  const ancestor = editAll(STARTS[input.start], input.shared, "shared");
  const local = editAll(ancestor, input.thisDevice, "local");
  const remote = editAll(ancestor, input.otherDevice, "remote");
  // Both are stored Plays: anything else is a mistake in this generator.
  playDocumentSchema.parse(local);
  playDocumentSchema.parse(remote);
  return { local, remote };
}

/** Makes both versions and the picks, then runs the real combine as the Inbox's "Save combined Play" does. */
export function build(input: Case): Built {
  const { local, remote } = versions(input);
  const base = input.base === "local" ? local : remote;
  const donor = input.base === "local" ? remote : local;
  const chosen = <T extends { readonly id: string }>(
    items: readonly T[],
    flags: readonly boolean[],
  ) => items.filter((_, index) => flags[index] === true).map(({ id }) => id);
  const picks: CombinePicks = {
    playerIds: chosen(donor.players, input.pick.players),
    pathIds: chosen(donor.paths, input.pick.paths),
    labelIds: chosen(donor.labels, input.pick.labels),
    assignmentIds: chosen(donor.assignments, input.pick.assignments),
  };
  return {
    base,
    donor,
    picks,
    combined: combinePlayDocuments(base, donor, picks),
  };
}

const textArb = fc.constantFrom("Win to the flat", "Push 5, sit", "", "Hot");
const editArb: fc.Arbitrary<Edit> = fc.oneof(
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("add man" as const),
      man: fc.nat(20),
      shift: fc.integer({ min: -4, max: 4 }),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("add route" as const),
      man: fc.nat(20),
      shape: fc.nat(10),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("add note" as const),
      route: fc.option(fc.nat(20), { freq: 4 }),
      text: textArb,
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("add assignment" as const),
      man: fc.nat(20),
      text: textArb,
      onRoute: fc.boolean(),
      target: fc.option(fc.nat(20), { freq: 2 }),
    }),
  },
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("bend route" as const),
      route: fc.nat(20),
      by: fc.integer({ min: 1, max: 3 }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("reword note" as const),
      note: fc.nat(20),
      text: textArb,
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("reword assignment" as const),
      assignment: fc.nat(20),
      text: textArb,
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("delete route" as const),
      route: fc.nat(20),
    }),
  },
  {
    // A man one version lacks is how a picked route or assignment loses its
    // man, so this edit is weighted up.
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("delete man" as const),
      man: fc.nat(20),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      kind: fc.constant("delete note" as const),
      note: fc.nat(20),
    }),
  },
);
const flagsArb = fc.array(fc.boolean(), { maxLength: 30 });

export const caseArb: fc.Arbitrary<Case> = fc.record({
  start: fc.constantFrom(...(Object.keys(STARTS) as (keyof typeof STARTS)[])),
  shared: fc.array(editArb, { maxLength: 5 }),
  thisDevice: fc.array(editArb, { maxLength: 4 }),
  otherDevice: fc.array(editArb, { maxLength: 4 }),
  base: fc.constantFrom("local" as const, "remote" as const),
  pick: fc.record({
    players: flagsArb,
    paths: flagsArb,
    labels: flagsArb,
    assignments: flagsArb,
  }),
});

const same = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);
/** The item as a copy of it should look: every field but its id. */
const withoutId = <T extends { readonly id: string }>(item: T): Omit<T, "id"> =>
  Object.fromEntries(
    Object.entries(item).filter(([key]) => key !== "id"),
  ) as Omit<T, "id">;
const noteContent = (label: TextLabel) => {
  const rest = withoutId(label);
  return {
    ...rest,
    ...(rest.binding ? { binding: { ...rest.binding, pathId: "" } } : {}),
  };
};
type Action = Assignment["actions"][number];
const pathOf = (action: Action): string | undefined =>
  action.kind === "movement"
    ? action.pathId
    : "target" in action && action.target?.kind === "path"
      ? action.target.pathId
      : undefined;
const playerOf = (action: Action): string | undefined =>
  "target" in action && action.target?.kind === "player"
    ? action.target.playerId
    : undefined;
const actionContent = (action: Action) => {
  const rest = withoutId(action);
  if (action.kind === "movement") return { ...rest, pathId: "" };
  if ("target" in action && action.target?.kind === "path")
    return { ...rest, target: { ...action.target, pathId: "" } };
  return rest;
};
const assignmentContent = (assignment: Assignment) => ({
  ...withoutId(assignment),
  actions: assignment.actions.map(actionContent),
});

const duplicates = (ids: readonly string[]) =>
  ids.filter((id, index) => ids.indexOf(id) !== index);

/**
 * The picked items of the other version that the combine copies. A pick is
 * left out on purpose (combine.ts) when a man or route it points at is on
 * neither the base nor the picks: a route or assignment without its man, a
 * note or assignment without its route.
 */
function copied({ base, donor, picks }: Built) {
  const men = new Set([
    ...base.players.map(({ id }) => id),
    ...picks.playerIds,
  ]);
  const paths = donor.paths.filter(
    (path) => picks.pathIds.includes(path.id) && men.has(path.playerId),
  );
  const routes = new Set([
    ...base.paths.map(({ id }) => id),
    ...paths.map(({ id }) => id),
  ]);
  const reaches = (action: Action) => {
    const route = pathOf(action);
    const man = playerOf(action);
    return (
      (route === undefined || routes.has(route)) &&
      (man === undefined || men.has(man))
    );
  };
  return {
    paths,
    labels: donor.labels.filter(
      (label) =>
        picks.labelIds.includes(label.id) &&
        (!label.binding || routes.has(label.binding.pathId)),
    ),
    assignments: donor.assignments.filter(
      (assignment) =>
        picks.assignmentIds.includes(assignment.id) &&
        men.has(assignment.playerId) &&
        assignment.actions.every(reaches),
    ),
  };
}

/** Each property returns what is wrong, or undefined. */
export const properties = {
  /** Everything on the version he keeps is on the combined Play, unchanged and in its order. */
  keeps_base(built: Built): string | undefined {
    const { base, combined } = built;
    for (const key of ["players", "paths", "labels", "assignments"] as const) {
      const kept = combined[key].slice(0, base[key].length);
      if (!same(kept, base[key]))
        return `the combined Play's ${key} do not start with the base version's ${key}`;
    }
    const rest = (play: PlayDocument) => ({
      ...play,
      players: [],
      paths: [],
      labels: [],
      assignments: [],
    });
    if (!same(rest(combined), rest(base)))
      return "the combined Play's name, notes, formation or other fields differ from the base version's";
    return undefined;
  },

  /** Every item he picked is on the combined Play as the other version has it, and nothing he did not pick is added. */
  keeps_picks(built: Built): string | undefined {
    const { base, donor, combined, picks } = built;
    const want = copied(built);
    for (const id of picks.playerIds) {
      const man = combined.players.find((player) => player.id === id);
      if (!man) return `the picked man ${id} is not on the combined Play`;
      // A man the kept version lacks comes over as the other version has him.
      const theirs = donor.players.find((player) => player.id === id);
      if (
        !base.players.some((player) => player.id === id) &&
        !same(man, theirs)
      )
        return `the picked man ${id} is on the combined Play, but not as the other version has him`;
    }
    const added = {
      players: combined.players.slice(base.players.length),
      paths: combined.paths.slice(base.paths.length),
      labels: combined.labels.slice(base.labels.length),
      assignments: combined.assignments.slice(base.assignments.length),
    };
    const matchAll = <T, C>(
      name: string,
      wanted: readonly T[],
      got: readonly T[],
      content: (item: T) => C,
    ): string | undefined => {
      const left = got.map((item) => JSON.stringify(content(item)));
      for (const item of wanted) {
        const at = left.indexOf(JSON.stringify(content(item)));
        if (at < 0)
          return `a picked ${name} is missing from the combined Play: ${JSON.stringify(content(item)).slice(0, 160)}`;
        left.splice(at, 1);
      }
      if (left.length > 0)
        return `the combined Play has ${left.length} ${name}(s) nobody picked`;
      return undefined;
    };
    return (
      matchAll("route", want.paths, added.paths, withoutId) ??
      matchAll("note", want.labels, added.labels, noteContent) ??
      matchAll(
        "assignment",
        want.assignments,
        added.assignments,
        assignmentContent,
      ) ??
      (added.players.some(
        (player) =>
          !picks.playerIds.includes(player.id) ||
          base.players.some(({ id }) => id === player.id),
      )
        ? "the combined Play adds a man nobody picked, or a second copy of a man"
        : undefined)
    );
  },

  /** No two men, routes, notes or assignments on the combined Play share an id. */
  ids_unique({ combined }: Built): string | undefined {
    for (const key of ["players", "paths", "labels", "assignments"] as const) {
      const twice = duplicates(combined[key].map(({ id }) => id));
      if (twice.length > 0) return `two ${key} share the id ${twice[0]}`;
    }
    return undefined;
  },

  /** No two assignment actions on the combined Play share an id. */
  action_ids_unique({ combined }: Built): string | undefined {
    const twice = duplicates(
      combined.assignments.flatMap(({ actions }) =>
        actions.map(({ id }) => id),
      ),
    );
    return twice.length > 0
      ? `two assignment actions share the id ${twice[0]}`
      : undefined;
  },

  /** Every route, man and note a combined item points at is on the combined Play. */
  refs_resolve({ combined }: Built): string | undefined {
    const men = new Set(combined.players.map(({ id }) => id));
    const routes = new Set(combined.paths.map(({ id }) => id));
    for (const path of combined.paths)
      if (!men.has(path.playerId))
        return `route ${path.id} belongs to a man who is not on the Play`;
    for (const label of combined.labels)
      if (label.binding && !routes.has(label.binding.pathId))
        return `note "${label.text}" is bound to route ${label.binding.pathId}, which is not on the Play`;
    for (const assignment of combined.assignments) {
      if (!men.has(assignment.playerId))
        return `assignment ${assignment.id} belongs to a man who is not on the Play`;
      for (const action of assignment.actions) {
        const route = pathOf(action);
        const man = playerOf(action);
        if (route !== undefined && !routes.has(route))
          return `assignment "${assignment.text}" names route ${route}, which is not on the Play`;
        if (man !== undefined && !men.has(man))
          return `assignment "${assignment.text}" names man ${man}, who is not on the Play`;
      }
    }
    return undefined;
  },

  /** A picked note or assignment points at the route it pointed at on the other version: the copy, when that route was copied too. */
  picks_stay_attached(built: Built): string | undefined {
    const { base, donor, combined } = built;
    const want = copied(built);
    const copiedRoutes = combined.paths.slice(base.paths.length);
    const expected = (route: string): readonly string[] => {
      const source = want.paths.find(({ id }) => id === route);
      if (!source) return [route];
      return copiedRoutes
        .filter((path) => same(withoutId(path), withoutId(source)))
        .map(({ id }) => id);
    };
    const donorRoute = (route: string) =>
      donor.paths.find(({ id }) => id === route);
    for (const [index, label] of combined.labels
      .slice(base.labels.length)
      .entries()) {
      const from = want.labels[index];
      if (!from?.binding || !label.binding) continue;
      const ok = expected(from.binding.pathId);
      if (!ok.includes(label.binding.pathId))
        return `the picked note "${label.text}" was on the other version's ${donorRoute(from.binding.pathId)?.kind ?? "route"} ${from.binding.pathId}, which was copied as ${ok.join(" or ")}, but the note is bound to ${label.binding.pathId}${base.paths.some(({ id }) => id === label.binding?.pathId) ? ", this version's own route" : ""}`;
    }
    for (const [index, assignment] of combined.assignments
      .slice(base.assignments.length)
      .entries()) {
      const from = want.assignments[index];
      if (!from) continue;
      for (const [at, action] of assignment.actions.entries()) {
        const before = from.actions[at];
        const route = before ? pathOf(before) : undefined;
        if (route === undefined) continue;
        const ok = expected(route);
        const now = pathOf(action);
        if (now === undefined || !ok.includes(now))
          return `the picked assignment "${assignment.text}" was on the other version's route ${route}, which was copied as ${ok.join(" or ")}, but it names ${now}${base.paths.some(({ id }) => id === now) ? ", this version's own route" : ""}`;
      }
    }
    return undefined;
  },

  /** "Save combined Play" is accepted: the combined Play passes the check Convex runs on it (playDocumentSchema, through migrateStoredPlayDocument). */
  saves({ combined }: Built): string | undefined {
    const parsed = playDocumentSchema.safeParse(combined);
    return parsed.success
      ? undefined
      : `the combined Play is refused: ${parsed.error.issues.map(({ message }) => message).join("; ")}`;
  },
} as const;

export type PropertyName = keyof typeof properties;

/** The case as a Coach would tell it, for a counterexample. */
export function tell(input: Case, built: Built): string {
  const edits = (edits: readonly Edit[]) =>
    edits.length === 0
      ? "nothing"
      : edits.map((change) => JSON.stringify(change)).join(", ");
  const names = (ids: readonly string[]) =>
    ids.length ? ids.join(", ") : "none";
  return [
    `  start from "${input.start}"`,
    `  before the devices went apart: ${edits(input.shared)}`,
    `  on this device: ${edits(input.thisDevice)}`,
    `  on the other device: ${edits(input.otherDevice)}`,
    `  base kept: ${input.base === "local" ? "this device's version" : "the other device's version"}`,
    `  picked men: ${names(built.picks.playerIds)}`,
    `  picked routes: ${names(built.picks.pathIds)}`,
    `  picked notes: ${names(built.picks.labelIds)}`,
    `  picked assignments: ${names(built.picks.assignmentIds)}`,
  ].join("\n");
}
