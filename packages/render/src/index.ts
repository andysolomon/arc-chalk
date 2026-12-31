import type {
  Color,
  Coordinate,
  FieldLandmarks,
  FieldProfile,
  FieldWindow,
  MovementPath,
  PlayDocument,
  Player,
  TextLabel,
} from "@chalk/domain";
import {
  assignmentForPath,
  defenderCoachingMarks,
  buildFieldLandmarks,
  evaluatePlayAt,
  GHOST_TRAIL_OPACITY,
  groupDesignationOf,
  holdPathsInsideSidelines,
  labelSideOfBall,
  leavesTrail,
  lineSideOfBall,
  opposingUnit,
  playbackShowsAnimation,
  planPlay,
  quickCallName,
} from "@chalk/domain";

import {
  defaultPresentation,
  effectiveLayers,
  pageKindSpec,
  resolveTypeDensity,
  shadowShown,
  type FieldMarkingStyle,
  type Presentation,
  type TypeDensity,
  type TypePresetId,
} from "./presentation";

export interface ScenePlayer extends Pick<
  Player,
  | "id"
  | "unit"
  | "symbol"
  | "label"
  | "sublabel"
  | "fill"
  | "color"
  | "role"
  | "group"
  | "groupDesignation"
> {
  readonly position: Coordinate;
  readonly coachingMarks?: readonly string[];
  /**
   * A man faded back rather than removed — the Position view keeps the
   * other groups on the field at 22% so the sheet keeps its context.
   */
  readonly opacity?: number;
}

export interface ScenePath extends Pick<
  MovementPath,
  | "id"
  | "kind"
  | "playerId"
  | "points"
  | "branches"
  | "style"
  | "variant"
  | "coverageArea"
  | "covers"
  | "readOrder"
  | "conversion"
  | "coachingNote"
> {
  /**
   * What the man running this line is told to do. The wording belongs to him
   * rather than to the line (ADR 0011); the scene carries it here because it
   * is drawn at the end of the line it is about.
   */
  readonly assignment?: string;
  /** Ghosted routes sit behind the traveled trail. */
  readonly opacity?: number;
  /** The traveled portion of a line at the current frame. */
  readonly trail?: boolean;
}

export type SceneLabel = Pick<
  TextLabel,
  | "id"
  | "position"
  | "text"
  | "color"
  | "size"
  | "box"
  | "boxColor"
  | "caps"
  | "mono"
  | "role"
  | "unit"
  | "leader"
>;

export interface SceneBall {
  readonly position: Coordinate;
  readonly color: Color;
}

export interface RenderScene {
  readonly schemaVersion: 2;
  readonly playId: string;
  readonly playName: string;
  readonly field: {
    readonly profile: FieldProfile;
    readonly landmarks: FieldLandmarks;
    readonly lineOfScrimmageDepthYards: 0;
    readonly style: FieldMarkingStyle;
  };
  readonly typePreset: TypePresetId;
  readonly type: TypeDensity;
  /** Route stroke width in frame pixels; absent draws the editor's 2.5. */
  readonly lineWeight?: number;
  /**
   * The unit this Play is not about. Its men are the look the Play is drawn
   * against, and a screen sets them back.
   */
  readonly shadowUnit?: Player["unit"];
  readonly players: readonly ScenePlayer[];
  readonly paths: readonly ScenePath[];
  readonly labels: readonly SceneLabel[];
  /** Only while the Play is running: the still diagram has no ball on it. */
  readonly ball?: SceneBall;
}

export interface RenderSceneOptions {
  readonly fieldWindow?: FieldWindow;
  readonly presentation?: Presentation;
  /**
   * Absolute timeline time. Snap is 0. Absent, or at rest at the timeline
   * start, keeps the static diagram — players at stance, routes at full
   * weight.
   */
  readonly atMs?: number;
  readonly playing?: boolean;
  /**
   * The men a sheet is about. Everyone else stays on the field faded to
   * `fadedOpacity` (the original's 22%) with their coaching text taken off,
   * so a position coach's handout still shows where his men fit.
   */
  readonly emphasis?: {
    readonly playerIds: ReadonlySet<string>;
    readonly fadedOpacity?: number;
  };
  /** Route stroke width override — wristband thumbnails draw at 1.5. */
  readonly lineWeight?: number;
}

export const FADED_GROUP_OPACITY = 0.22;

function resolveLabelPosition(
  play: PlayDocument,
  label: TextLabel,
): Coordinate {
  const binding = label.binding;
  if (!binding) return label.position;

  const path = play.paths.find(({ id }) => id === binding.pathId);
  if (!path || path.points.length < 2) return label.position;

  const segmentIndex = Math.min(
    Math.max(1, binding.segmentIndex),
    path.points.length - 1,
  );
  const start = path.points[segmentIndex - 1]!;
  const end = path.points[segmentIndex]!;
  const progress = binding.progress;
  const remaining = 1 - progress;
  const position = end.control
    ? {
        lateralYards:
          remaining * remaining * start.lateralYards +
          2 * remaining * progress * end.control.lateralYards +
          progress * progress * end.lateralYards,
        depthYards:
          remaining * remaining * start.depthYards +
          2 * remaining * progress * end.control.depthYards +
          progress * progress * end.depthYards,
      }
    : {
        lateralYards:
          start.lateralYards +
          (end.lateralYards - start.lateralYards) * progress,
        depthYards:
          start.depthYards + (end.depthYards - start.depthYards) * progress,
      };

  return {
    lateralYards: position.lateralYards + binding.offset.lateralYards,
    depthYards: position.depthYards + binding.offset.depthYards,
  };
}

/**
 * The Play without its shadow: the other unit's men, the lines they run and
 * the notes marked as theirs come off, and the Play's own side stays exactly
 * as drawn. What is hidden is still in the document; only the picture
 * changes (ADR 0053).
 */
export function withoutShadow(play: PlayDocument): PlayDocument {
  const shadow = opposingUnit(play.unit);
  return {
    ...play,
    players: play.players.filter((player) => player.unit !== shadow),
    paths: play.paths.filter((path) => lineSideOfBall(play, path) !== shadow),
    labels: play.labels.filter((label) => labelSideOfBall(label) !== shadow),
  };
}

export function buildRenderScene(
  source: PlayDocument,
  options: RenderSceneOptions = {},
): RenderScene {
  const presentation = options.presentation ?? defaultPresentation;
  const page = pageKindSpec(presentation.pageKind);
  const layers = effectiveLayers(presentation);
  // Held between the sidelines before anything is projected, so a Play
  // stored with a line past the paint is still drawn on it.
  const play = holdPathsInsideSidelines(
    shadowShown(presentation) ? source : withoutShadow(source),
  );
  const plan = options.atMs === undefined ? undefined : planPlay(play);
  const animated =
    plan !== undefined &&
    options.atMs !== undefined &&
    playbackShowsAnimation(
      options.atMs,
      plan.startMs,
      options.playing === true,
    );
  const frame =
    animated && options.atMs !== undefined && plan !== undefined
      ? evaluatePlayAt(play, options.atMs, plan)
      : undefined;
  const emphasis = options.emphasis;
  const fadedOpacity = emphasis?.fadedOpacity ?? FADED_GROUP_OPACITY;
  const faded = (playerId: string): boolean =>
    emphasis !== undefined && !emphasis.playerIds.has(playerId);
  // Read off the whole Play, as the panels read it, whichever side is hidden.
  const designations = new Map(
    source.players.flatMap((man) => {
      const designation = groupDesignationOf(source, man);
      return designation ? [[man.id, designation] as const] : [];
    }),
  );
  return {
    schemaVersion: 2,
    playId: play.id,
    playName: play.name,
    shadowUnit: opposingUnit(source.unit),
    ...(options.lineWeight === undefined
      ? {}
      : { lineWeight: options.lineWeight }),
    field: {
      profile: structuredClone(play.fieldProfile),
      landmarks: buildFieldLandmarks(
        play.fieldProfile,
        options.fieldWindow ?? page.window,
      ),
      lineOfScrimmageDepthYards: 0,
      style: page.style,
    },
    typePreset: presentation.typePreset,
    type: resolveTypeDensity(presentation),
    players: play.players.map(
      ({
        id,
        unit,
        position,
        symbol,
        label,
        sublabel,
        fill,
        color,
        role,
        group,
        groupDesignation,
        defensiveTechnique,
      }) => ({
        id,
        unit,
        position: frame?.playerPositions[id] ?? position,
        coachingMarks: defenderCoachingMarks(play, {
          id,
          unit,
          position,
          symbol,
          label,
          sublabel,
          fill,
          color,
          role,
          group,
          groupDesignation,
          defensiveTechnique,
        }),
        symbol,
        label,
        sublabel,
        fill,
        color,
        ...(role === undefined ? {} : { role }),
        ...(group === undefined ? {} : { group }),
        ...(designations.has(id)
          ? { groupDesignation: designations.get(id)! }
          : {}),
        ...(faded(id) ? { opacity: fadedOpacity } : {}),
      }),
    ),
    paths: [
      ...play.paths.map((path) => {
        const {
          id,
          kind,
          playerId,
          points,
          branches,
          style,
          variant,
          coverageArea,
          covers,
          readOrder,
          conversion,
          coachingNote,
        } = path;
        // A quick route is named for its call under the line, the way a
        // concept's routes are named by the words the concept gives them.
        const assignment =
          assignmentForPath(play, id)?.text.trim() ||
          (kind === "route" ? quickCallName(path) : undefined);
        if (faded(playerId)) {
          return {
            id,
            kind,
            playerId,
            points,
            branches,
            style,
            ...(variant === undefined ? {} : { variant }),
            ...(coverageArea === undefined ? {} : { coverageArea }),
            ...(covers === undefined ? {} : { covers }),
            opacity: fadedOpacity,
          };
        }
        return {
          id,
          kind,
          playerId,
          points,
          branches,
          style,
          ...(variant === undefined ? {} : { variant }),
          ...(coverageArea === undefined ? {} : { coverageArea }),
          ...(covers === undefined ? {} : { covers }),
          ...(layers.reads && readOrder !== undefined ? { readOrder } : {}),
          ...(layers.conversions && conversion !== undefined
            ? { conversion }
            : {}),
          // A motion's note is the only thing written on it (ADR 0080),
          // so it prints the way a conversion does; on any other line the
          // note waits for the Notes layer.
          ...((kind === "motion" ? layers.conversions : layers.notes) &&
          coachingNote !== undefined
            ? { coachingNote }
            : {}),
          ...(layers.assigns && assignment ? { assignment } : {}),
          ...(frame === undefined ? {} : { opacity: GHOST_TRAIL_OPACITY }),
        };
      }),
      ...(frame && plan ? plan.items : []).flatMap((item) => {
        const source = item.path;
        const points =
          frame?.trails.find(({ pathId }) => pathId === source.id)?.points ??
          [];
        // A running Play is drawn once and then only patched (ADR 0002), so
        // a line has its trail on the field before its man has left one.
        if (points.length < 2 && !(options.playing && leavesTrail(item))) {
          return [];
        }
        return [
          {
            id: `${source.id}-trail`,
            kind: source.kind,
            playerId: source.playerId,
            points: points.map((point) => ({
              lateralYards: point.lateralYards,
              depthYards: point.depthYards,
            })),
            branches: [],
            style: {
              ...source.style,
              // A flight is dotted, so it does not read as a man's track.
              line:
                source.kind === "ball"
                  ? ("dotted" as const)
                  : ("solid" as const),
              ending: "none" as const,
            },
            trail: true,
          },
        ];
      }),
    ],
    labels: layers.text
      ? play.labels.map((label) => ({
          id: label.id,
          position: resolveLabelPosition(play, label),
          text: label.text,
          color: label.color,
          size: label.size,
          box: label.box,
          boxColor: label.boxColor,
          ...(label.caps === undefined ? {} : { caps: label.caps }),
          ...(label.mono === undefined ? {} : { mono: label.mono }),
          ...(label.role === undefined ? {} : { role: label.role }),
          ...(label.unit === undefined ? {} : { unit: label.unit }),
          ...(label.leader === undefined ? {} : { leader: label.leader }),
        }))
      : [],
    ...(frame?.ball && plan?.ball
      ? { ball: { position: frame.ball, color: plan.ball.color } }
      : {}),
  };
}

export * from "./presentation";
export * from "./svg";
export * from "./unit-palette";
