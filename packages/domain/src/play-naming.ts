import { unitName } from "./play-classification";
import { assignmentForPath } from "./commands";
import { stockConcepts } from "./concepts";
import { coverageCallOf, coverageNamed } from "./coverage-calls";
import { stockFormations } from "./formation-catalogue";
import {
  assignRoles,
  ballLateralYards,
  currentFormation,
  defensivePlayers,
  isBackfieldStance,
  offensivePlayers,
} from "./formations";
import { composedPlayName, UNTITLED_PLAY_NAME } from "./library";
import { coachDefensiveCall, stockDefensiveCalls } from "./defense-catalogue";
import { defensiveCallOf, lineCallName } from "./line-names";
import type { Formation, MovementPath, PlayDocument, Player } from "./schema";

/**
 * What Chalk calls a Play the Coach has not named (ADR 0105). It reads the
 * name off the field: the concept and the set, or the front and the
 * coverage. Routes the Coach drew by hand have no name to read, so those are
 * put into words here for a model to name.
 */

/**
 * Whether the Play's name is Chalk's to change: nobody has named it, or the
 * name on it is still the one Chalk gave it. A Play of a Concept is named
 * after that Concept, so it is left alone.
 */
export function isNamedByChalk(play: PlayDocument): boolean {
  return (
    play.conceptSource === undefined &&
    (play.name === UNTITLED_PLAY_NAME || play.name === play.autoName)
  );
}

/**
 * The stock concept most of the routes carry. A pass concept is a combination,
 * so two or more have to carry it. A run has one route, the ball carrier's.
 */
function conceptDrawn(play: PlayDocument): string | undefined {
  const routes = play.paths.filter(
    ({ kind, variant }) => kind === "route" && variant !== "alternate",
  );
  return stockConcepts.find(({ key, type }) => {
    const carrying = routes.filter(({ concept }) => concept === key).length;
    return carrying >= (type === "run" ? 1 : 2) && carrying * 2 > routes.length;
  })?.name;
}

/** The call the defense is in, with the coverage it was changed to. */
function defenseRead(
  play: PlayDocument,
  formations: readonly Formation[],
): string | undefined {
  const call = defensiveCallOf(play, [
    ...stockDefensiveCalls,
    ...formations
      .filter(({ unit }) => unit === "defense")
      .map(coachDefensiveCall),
  ]);
  const coverage = coverageCallOf(play);
  if (!call) return undefined;
  if (!coverage || coverage.key === coverageNamed(call.coverage)) {
    return call.formation.name;
  }
  // A front the Coach saved names no coverage, so its name stays whole.
  const front = call.coverage === "" ? call.formation.name : call.front;
  return `${front} ${coverage.name}`;
}

/** What Chalk can read off a Play without asking anyone. */
export interface PlayReading {
  /** The set the offense is in, or the call the defense is in. */
  readonly look?: string;
  /** The concept on the field, by the catalogue's name. */
  readonly idea?: string;
}

/** `formations` are the sets and fronts the Coach saved in the open book. */
export function readPlay(
  play: PlayDocument,
  formations: readonly Formation[] = [],
): PlayReading {
  if (play.unit === "defense") {
    const look = defenseRead(play, formations);
    return look === undefined ? {} : { look };
  }
  const look = currentFormation(play, [
    ...stockFormations,
    ...formations.filter(({ unit }) => unit !== "defense"),
  ])?.name;
  const idea = conceptDrawn(play);
  return {
    ...(look === undefined ? {} : { look }),
    ...(idea === undefined ? {} : { idea }),
  };
}

/** The name a reading makes, or undefined when there is nothing to go on. */
export function playNameFrom({ look, idea }: PlayReading): string | undefined {
  if (idea === undefined) return look;
  return look === undefined ? idea : composedPlayName(idea, look);
}

/** The name, or the name with the first number no other Play has. */
function numbered(name: string, taken: ReadonlySet<string>): string {
  if (!taken.has(name)) return name;
  let number = 2;
  while (taken.has(`${name} ${number}`)) number += 1;
  return `${name} ${number}`;
}

/** What naming a Play needs to know about the book it is in. */
export interface NamingBook {
  /** The sets and fronts the Coach saved. */
  readonly formations: readonly Formation[];
  /** The names of the book's other Plays. */
  readonly taken: ReadonlySet<string>;
}

const ending = (look: string) => composedPlayName("", look);

/** The idea in a name Chalk made, which stands before the look. */
function ideaInName(name: string, { look }: PlayReading): string | undefined {
  const at = look === undefined ? -1 : name.indexOf(ending(look));
  return at > 0 ? name.slice(0, at) : undefined;
}

/**
 * The name an edit leaves the Play with, or undefined to leave its name as it
 * is. A name changes only when what Chalk reads does, so moving a man a yard
 * renames nothing. An idea a model gave stays on through a change of set.
 */
export function playNameAfterEdit(
  before: PlayDocument,
  after: PlayDocument,
  book: NamingBook,
): string | undefined {
  if (after.name !== before.name || !isNamedByChalk(after)) return undefined;
  const was = readPlay(before, book.formations);
  const now = readPlay(after, book.formations);
  const name = playNameFrom(now);
  if (name === undefined) return undefined;
  if (after.name !== UNTITLED_PLAY_NAME && name === playNameFrom(was)) {
    return undefined;
  }
  const kept =
    now.idea === undefined && was.idea === undefined
      ? ideaInName(before.name, was)
      : undefined;
  return numbered(
    kept === undefined ? name : (playNameFrom({ ...now, idea: kept }) ?? name),
    book.taken,
  );
}

/** A break this far off straight upfield is no longer a vertical. */
const VERTICAL_DEGREES = 20;
/** Past this it runs across the field, and past the next it comes back. */
const ACROSS_DEGREES = 62;
const BACK_DEGREES = 105;
/** A break under this depth is a quick one: a slant, a drag or a flat. */
const QUICK_BREAK_YARDS = 4.5;

/** The route a hand-drawn line looks like, as "12-yard in". */
function drawnRoute(path: MovementPath, ball: number): string | undefined {
  const stance = path.points[0];
  const end = path.points.at(-1);
  if (stance === undefined || end === undefined || path.points.length < 2) {
    return undefined;
  }
  const from = path.points.at(-2)!;
  const outward = stance.lateralYards < ball ? -1 : 1;
  const across = (end.lateralYards - from.lateralYards) * outward;
  const up = end.depthYards - from.depthYards;
  const off = (Math.atan2(Math.abs(across), up) * 180) / Math.PI;
  const breakAt = from.depthYards - stance.depthYards;
  const quick = breakAt < QUICK_BREAK_YARDS;
  const inside = across < 0;
  const route =
    off < VERTICAL_DEGREES
      ? "go"
      : off < ACROSS_DEGREES
        ? inside
          ? quick
            ? "slant"
            : "post"
          : quick
            ? "fade"
            : "corner"
        : off < BACK_DEGREES
          ? inside
            ? quick
              ? "drag"
              : "in"
            : quick
              ? "flat"
              : "out"
          : inside
            ? "curl"
            : "comeback";
  return route === "go" || quick
    ? route
    : `${Math.round(breakAt)}-yard ${route}`;
}

const LINE_ROLES: ReadonlySet<string> = new Set(["LT", "LG", "C", "RG", "RT"]);
/** Outside this, a back's run is around the end. */
const TACKLE_BOX_YARDS = 5;

/**
 * Each man's job in a few words, as "Z (right): 12-yard in". The line is one
 * entry, since five men on one call say one thing. Its blocks also tell a
 * back's run from his route.
 */
function jobsOf(play: PlayDocument): readonly string[] {
  const offense = play.unit !== "defense";
  const men: readonly Player[] = offense
    ? offensivePlayers(play)
    : defensivePlayers(play);
  const roles = offense ? assignRoles(men) : [];
  const ball = ballLateralYards(men);
  const linesOf = (man: Player) =>
    play.paths.filter(
      ({ playerId, variant }) => playerId === man.id && variant !== "alternate",
    );
  const onLine = (index: number) => LINE_ROLES.has(roles[index] ?? "");
  const calls = new Set(
    men
      .filter((_, index) => onLine(index))
      .flatMap(linesOf)
      .map((path) => lineCallName(play, path) ?? "Block"),
  );
  const run =
    calls.size > 0 && !calls.has("Pass set") && play.protection === undefined;
  const shape = (man: Player, path: MovementPath): string | undefined => {
    if (path.kind !== "route") return path.kind;
    if (!run || !isBackfieldStance(man.position, ball)) {
      return drawnRoute(path, ball);
    }
    const across = path.points.at(-1)!.lateralYards - ball;
    return `run ${Math.abs(across) > TACKLE_BOX_YARDS ? "outside" : "inside"} ${across < 0 ? "left" : "right"}`;
  };
  const jobs = men.flatMap((man, index) => {
    if (onLine(index)) return [];
    const role = roles[index];
    const side = man.position.lateralYards < ball ? "left" : "right";
    return linesOf(man).flatMap((path) => {
      const job =
        assignmentForPath(play, path.id)?.text.trim() ||
        lineCallName(play, path, role === undefined ? {} : { role }) ||
        shape(man, path);
      return job ? [`${man.label || role || "Man"} (${side}): ${job}`] : [];
    });
  });
  return [
    ...jobs,
    ...(calls.size === 0 ? [] : [`Line: ${[...calls].join(", ")}`]),
  ].map((job) => job.slice(0, 80));
}

/** What a model is told about a Play it is asked to name, and nothing more. */
export interface PlayNameBrief {
  readonly unit: string;
  readonly look?: string;
  readonly jobs: readonly string[];
}

/** One man's route is not yet a combination to name. */
const JOBS_TO_NAME = 2;

/**
 * The brief for a Play whose idea Chalk cannot read: an offense with lines on
 * it and no stock concept, or a defense in no call it knows. Undefined when
 * the name is the Coach's, when the reading is already a name, or when too
 * few men have a job yet.
 */
export function playNameBrief(
  play: PlayDocument,
  book: Pick<NamingBook, "formations">,
): PlayNameBrief | undefined {
  if (!isNamedByChalk(play)) return undefined;
  const { look, idea } = readPlay(play, book.formations);
  if (idea !== undefined) return undefined;
  if (play.unit === "defense" && look !== undefined) return undefined;
  const jobs = jobsOf(play).slice(0, 16);
  if (jobs.length < JOBS_TO_NAME) return undefined;
  return {
    unit: unitName(play.unit),
    ...(look === undefined ? {} : { look: look.slice(0, 80) }),
    jobs,
  };
}

/** The Play's name with an idea a model gave it. */
export function playNameWithIdea(
  play: PlayDocument,
  idea: string,
  book: NamingBook,
): string {
  const { look } = readPlay(play, book.formations);
  return numbered(
    look === undefined ? idea : composedPlayName(idea, look),
    book.taken,
  );
}

/** Whether the Play's name already holds an idea, a model's or a concept's. */
export function hasNamedIdea(
  play: PlayDocument,
  book: Pick<NamingBook, "formations">,
): boolean {
  return ideaInName(play.name, readPlay(play, book.formations)) !== undefined;
}
