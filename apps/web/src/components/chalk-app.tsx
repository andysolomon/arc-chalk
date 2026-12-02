import { DefensiveAdjustmentsDialog } from "./defensive-adjustments-dialog";
import { TipsPage, type DefensiveTip } from "../coaching/tips-page";
import { SelectionToolbar } from "./selection-toolbar";
import {
  endingChoices,
  lineStyleChoices,
  playerFillChoices,
  playerSymbolChoices,
  quarterbackPassCalls,
  quarterbackRunCalls,
  quickBackBlockCalls,
  quickBlockCalls,
  routeColorChoices,
} from "./inspector-choices";
import {
  assignmentForPath,
  applyPlayCommand,
  diffPlayDocuments,
  ballPosition,
  ballSpotNames,
  currentBallSpot,
  createStableId,
  currentDefensiveCall,
  defensiveCallName,
  coverableReceivers,
  manCoverageFor,
  manCoverageScheme,
  type CoverableReceiver,
  type ReceiverKind,
  currentFormation,
  deletePathsCommand,
  DEFAULT_ZONE_COVERAGE_RADII,
  DEMO_HEADER_TITLE,
  demoCursor,
  demoHandoffPlay,
  demoItemOpacity,
  demoPanelRowOn,
  demoPlayLabel,
  demoPulses,
  demoToolIds,
  demoToolShortcuts,
  demoTour,
  demoTours,
  gotoDemoStep,
  startDemo,
  tickDemo,
  toggleDemoPlay,
  type DemoPlayback,
  type DemoTour,
  defensiveLineKinds,
  evaluatePlayAt,
  formatPlaybackClock,
  isLineman,
  labelRolePresets,
  planPlay,
  playbackShowsAnimation,
  resolvePathTiming,
  lineKindNames,
  lineKindChoices,
  lineKindWord,
  motionAtSnap,
  motionCallOf,
  motionCalls,
  labelSizeChoices,
  playErasureCommand,
  playErasures,
  legacyCanvasToYards,
  PRODUCT_NAME,
  blockPresets,
  defensiveCallsOfferedTo,
  defensivePresetsFor,
  lineCallKeys,
  linePresetByKey,
  isQuarterback,
  quickCallName,
  routeCallsFor,
  routePresetNames,
  stockConcepts,
  formationFromOffense,
  formationFromDefense,
  coachDefensiveCall,
  copyNameFor,
  coverageCalls,
  coverageMenOf,
  frontCalls,
  frontMenOf,
  openZonesOf,
  linebackerCalls,
  linebackerJobsOf,
  linebackerMenOf,
  emptyPlayDocument,
  inInstallOrder,
  stockDefensiveCalls,
  stockFormations,
  baseAlignment,
  defensiveCallsAt,
  addCoachPlayType,
  formatClassification,
  unitName,
  type Concept,
  scrimmageLine,
  type Coordinate,
  type LabelRole,
  type CoverageDepths,
  type Playbook,
  type FieldProfile,
  type Formation,
  type MovementPath,
  type Player,
  type BallSpot,
  type AlignmentResetTarget,
  type PlayCommand,
  type PlayAnimationPlan,
  type PlayDocument,
  type PlayerSideOfBall,
  type PlayUnit,
  type PlayErasure,
  type TextLabel,
} from "@chalk/domain";
import {
  addAlternateRouteCommand,
  applyMotionCallCommand,
  buildDeleteCommand,
  setMotionAtSnapCommand,
  defensiveAdjustmentCommand,
  addDepthLabelCommand,
  alignPlayersCommand,
  formationFix,
  cameraForBounds,
  cameraZoom,
  type FrameBounds,
  centreCamera,
  fitCamera,
  isAtFit,
  panCamera,
  zoomCamera,
  type Camera,
  addRouteChoiceCommand,
  canAddRouteChoice,
  MAX_ROUTE_CHOICES_PER_BREAK,
  applyConceptCommand,
  applyDefensiveCallCommand,
  applyFormationCommand,
  resetAlignmentCommand,
  applyLabelRoleCommand,
  applyPlayerRoutePresetCommand,
  applyRoutePresetCommand,
  baseRouteOf,
  keptRouteName,
  canDrawLine,
  spotBallCommand,
  conceptIsOn,
  applyCoverageCallCommand,
  applyFrontCallCommand,
  applyLinebackerCallCommand,
  applyLinePresetCommand,
  applyScreenLineCommand,
  SCREEN_LINE_CALL,
  screenLineIsOn,
  coverReceiverCommand,
  flipStrengthCommand,
  groupSelectionCommand,
  reverseRouteCommand,
  ungroupSelectionCommand,
  type PlayerAlignment,
  linemenOf,
  linePresetIsOn,
  fieldHitOptions,
  fieldInteraction,
  hitTestField,
  screenDistancePx,
  reorderSelectionCommand,
  flipPlayerLinesCommand,
  flipRouteCommand,
  removeRouteChoiceCommand,
  setPlayerCommand,
  insertedEntityIds,
  affectedLiveEntities,
  createLiveSnapshotStore,
  createPaintLoop,
  idleFieldInteraction,
  liveHandlePath,
  livePaintCanHold,
  setLabelAppearanceCommand,
  ROUTE_COACHING_LIMITS,
  setLabelTextCommand,
  setRouteAssignmentCommand,
  setRouteCoachingTextCommand,
  clampPlaybackTime,
  idlePlayback,
  pausePlayback,
  resetPlayback,
  seekPlayback,
  setPlaybackRate,
  tickPlayback,
  togglePlayback,
  setRouteKindCommand,
  setRouteReadCommand,
  setRouteStyleCommand,
  setRouteTimingCommand,
  type PlaybackClock,
  type PlaybackRate,
  type RouteTimingField,
  straightenRouteCommand,
  localSaveDetail,
  localSaveMessage,
  localSaveStatus,
  pruneFieldSelection,
  pickedItems,
  routePart,
  editorScreenQuery,
  idleStylus,
  penInterrupts,
  stylusDown,
  stylusIsPrecise,
  stylusRejects,
  stylusUp,
  touchNavigates,
  type StylusState,
  type EditorUndoState,
  type EditorVersionSummary,
  type FieldDrawingKind,
  type FieldDrawingMode,
  type FieldDrawingState,
  type FieldGesture,
  lineOf,
  type FieldHandleRef,
  type FieldInteractionContext,
  type FieldInteractionEvent,
  type FieldInteractionModel,
  type FieldItemRef,
  type PaintLoopSample,
  type LabelAppearance,
  type PlayerAppearance,
  repeatableIds,
  type ApplyCommandOptions,
  type BuildEdit,
  type CreateId,
} from "@chalk/editor";
import {
  buildPathStrokes,
  buildRenderScene,
  buildSvgRenderScene,
  createSvgProjection,
  projectTranslation,
  editorSvgViewport,
  projectCoordinate,
  unprojectPoint,
  type RenderScene,
  type SvgPoint,
  type SvgProjection,
  type SvgRenderScene,
  defaultPresentation,
  fieldLayerCatalog,
  shadowShown,
  resolveTypeDensity,
  type FieldLayerId,
  type Presentation,
} from "@chalk/render";
import type { IdentityPort, SyncOrchestrator, SyncSnapshot } from "@chalk/sync";
import { UnavailableIdentity } from "@chalk/sync";
import {
  createElement,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ComponentType,
  type ReactNode,
  type Ref,
} from "react";

import type { AppLifecycle } from "../app/app-lifecycle";
import type { NextChrome, TabBarParts } from "../shell/chrome";
import {
  defaultChromeState,
  SHELF_SORT_KEY,
  type ChalkRuntime,
  type ChromeState,
  type PlayMove,
} from "../app/editor-runtime";
import { useFieldPreference, useThemePreference } from "../app/theme";
import {
  FieldProfileSection,
  NewProfileForm,
} from "../library/field-profile-section";
import { LibraryAside, LibraryPanel } from "../library/library-panel";
import { ScopeBar } from "../library/scope-bar";
import { PlaybookBrowser } from "../library/playbook-browser";
import { PlaybookNameForm, PlaybooksShelf } from "../library/playbooks-shelf";
import { askToType, useFocusWhenAsked } from "./ask-to-type";
import { sortShelf, type ShelfSort } from "../library/shelf-order";
import { canSwitchPlay, createUntitledPlay } from "../library/library-actions";
import { FormationsPage } from "../library/formations-page";
import type { PlaySearchProjection, PlaybookSummary } from "@chalk/local-db";
import { GamePlansWorkspace } from "../library/game-plans-workspace";
import { defaultOutputSpec, type OutputSpec } from "../output/output-spec";
import { bookDefaultOrder, bookPlaysInOrder } from "../output/book-order";
import { OutputWorkspace } from "../output/output-workspace";
import type { PrintExportProps } from "../shell/print/print-export";
import { usePlaybookLibrary } from "../library/use-playbook-library";
import type { PlaybooksPageData } from "../shell/playbooks/playbooks-page";
import type { GamePlansPageData } from "../shell/game-plans/game-plans-page";
import { AccountPanel } from "./account-panel";
import { LifecycleIndicator, LifecycleNotices } from "./lifecycle-notices";
import { syncStatusLabel } from "./sync-status";
import { ConflictInboxHost } from "./conflict-inbox";
import {
  callSheetHtml,
  exportFileName,
  installPageHtml,
  libraryOrder,
  playbookHtml,
  positionGroup,
  positionViewHtml,
  practiceCardPlays,
  practiceCardsHtml,
  quizHtml,
  scoutCardPlays,
  scoutCardsHtml,
  slideHtml,
  rememberPreset,
  standaloneSvg,
  wristbandHtml,
  type OutputPreset,
  type PositionGroupId,
} from "@chalk/exports";

import {
  paletteCommands,
  type ActionMap,
  type MenuEntry,
} from "./editor-command-surface";
import {
  CommandPalette,
  ContextMenu,
  DefenseBrowser,
  ExportMenu,
  FormationBrowser,
  HelpEntries,
  HelpMenu,
  MoreMenu,
  NewPlayMenu,
  VersionsMenu,
  ShortcutReference,
  type WristbandPicker,
} from "./editor-overlays";
import {
  Disclosure,
  type FieldLayerToggle,
  Hint,
  LayerToggles,
  PresetPicker,
} from "./inspector-sections";
import type { PresetChoice } from "./preset-choices";
import {
  editorStatusHint,
  fieldCameraNote,
  SMALL_LABEL_PX,
} from "./editor-status-hint";
import {
  drawChoicesFor,
  drawKindForKey,
  pointerTools,
  tools,
  type ToolId,
} from "./tool-labels";
import { FieldMinimap } from "./field-minimap";
import { BackButton, LineHeading, MotionInspector } from "./motion-inspector";
import { LineCountChip, SnapGuideMark } from "./alignment-guides";
import { lineFaultWords, lineStatusWords } from "./line-count";
import { applyLiveFieldPaint, type LiveFieldPaint } from "./live-field-paint";
import { FieldDiagram } from "./field-diagram";
import { SELECTION_BLUE, sceneColors, selectionKey } from "./field-marks";
import { PlaybackBar } from "./playback-bar";
import {
  SettingsCard,
  SettingsOverlay,
  type SettingsDialogProps,
  type SettingsTab,
} from "./settings-overlay";
import { CoverageDepthsSection } from "./coverage-depths-section";
import { swallowRestOfPress, useDismissOnPressOutside } from "./page-press";
import { PlaySidebar, SidebarIcon, type SidebarRowSpec } from "./play-sidebar";
import { rosterFor, type Roster, type RosterRow } from "./assignments-roster";
import {
  ClassificationPanel,
  PlayClassificationControl,
  type AddPlayTypeOutcome,
} from "./play-classification-control";
import { PlaySharePanel } from "./play-share-panel";
import { readPlaybackNow } from "./playback-now";
import { createDiagramRenderer } from "./export-diagram";
import { downloadBlob, downloadText, pngFromSvg } from "./export-files";
import { openPrintField, svgMarkupForPrint } from "./print-field";
import {
  bestMatchName,
  coverageNote,
  type PlayerCoverage,
} from "./cover-words";
import { openPrintWindow } from "./print-window";
import {
  downloadFrameSequence,
  openProgressionStrip,
} from "./print-progression";
import { HeaderIcon, RailIcon } from "./rail-icons";
import { ChalkToolbarIcon, UnitLetter } from "./chalk-toolbar-icons";
import { renderToStaticMarkup } from "react-dom/server";

export { FieldDiagram };

/**
 * Where the Coach can be. Editor and Playbooks are the destinations in the
 * header (issue #65); Tips opens from Defensive adjustments, Demo lives
 * under Help, Present is an action, and Print is the preview behind
 * Print & export.
 */
type View = "Editor" | "Playbooks" | "Tips" | "Demo" | "Present" | "Print";
type Menu =
  | "more"
  | "export"
  | "versions"
  | "help"
  | "classify"
  | "new"
  /** The Playbooks page's own New play, apart from the header's. */
  | "newPage"
  | null;
type Overlay =
  | "palette"
  | "shortcuts"
  | "formations"
  | "defenses"
  | "playbook"
  | "game-plans"
  | "presets"
  | "conflicts"
  | "settings"
  | null;
type Tool = ToolId;

/** The destinations in the header (issue #65). */
const destinations: readonly { readonly view: View; readonly label: string }[] =
  [
    { view: "Editor", label: "Editor" },
    { view: "Playbooks", label: "Playbooks" },
  ];

/**
 * The three pages of the Playbooks destination (ADR 0060): the shelf of
 * books and the open book's own pages, the book of sets and calls, and
 * every Play with the filters that find one.
 */
type PlaybooksPage = "playbooks" | "formations" | "plays";
const playbooksPages: readonly {
  readonly id: PlaybooksPage;
  readonly label: string;
}[] = [
  { id: "playbooks", label: "Playbooks" },
  { id: "formations", label: "Formations" },
  { id: "plays", label: "Plays" },
];

/** The original's own wait before a held press becomes a menu. */
const LONG_PRESS_MS = 480;
/**
 * What the field reads from a pointer's release: the same whether React
 * delivered it to the field or the window caught one the field missed.
 */
type FieldPointerEvent = Pick<
  PointerEvent,
  "button" | "clientX" | "clientY" | "pointerId" | "pointerType" | "shiftKey"
>;
/**
 * The frame the renderer draws into, which is what the camera looks at. Taken
 * from the renderer rather than written out again, so the two cannot drift.
 */
const EDITOR_FRAME = Object.freeze({
  width: editorSvgViewport.width,
  height: editorSvgViewport.height,
});
/** How long the original leaves what just happened on screen. */
const TOAST_MS = 4200;
/** How long what the shelf just did stays said (issue #166). */
const NOTICE_MS = 6000;
/** What the status bar says while a defender's man is picked on the field. */
const COVER_PICK_HINT =
  "cover who? click the receiver he should cover · anywhere else or esc cancels";

/**
 * What a Coach writes on a route beyond drawing it. The read number, the
 * Assignment and its conversion print on the field, and the note does when
 * the Notes layer is on; all of them ride along with the route wherever it
 * goes.
 */
type RouteCoachingField =
  "readOrder" | "assignment" | "conversion" | "coachingNote";

/** Whether the device's own pointer is a blunt one, as the browser sees it. */
function deviceIsCoarse(): boolean {
  return (
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia("(pointer: coarse)").matches
  );
}

/**
 * How big a handle's invisible target is. Touch needs 44 CSS px (ADR 0016),
 * but a mouse does not: at that size a handle swallows the middle of a short
 * segment, and the segment underneath can no longer be clicked at all. A
 * fine pointer keeps the original's smaller targets and its precision.
 *
 * An iPad is the case that decides how this is asked. It calls itself coarse
 * whichever pointer the Coach has picked up, so asking the device would hand a
 * Pencil the finger's targets and lose exactly the precision he reached for it
 * to get. What last touched the field is the better answer.
 */
function handleTargetSize(
  zoom: number,
  precise: boolean,
): {
  readonly node: number;
  readonly control: number;
} {
  const base = precise ? { node: 13, control: 20 } : { node: 22, control: 44 };
  // These are CSS pixels, and the frame is drawn in frame units — so they
  // are divided by how big a frame unit actually is, and a handle stays the
  // size his finger is however far in he has zoomed and however small the
  // screen he is working on.
  return { node: base.node / zoom, control: base.control / zoom };
}

/**
 * What the Coach has picked, as a rectangle of the drawn frame, so the camera
 * can be asked to show it. A route counts every point it has, forks included,
 * because a route half off the screen has not been shown.
 */
function selectionFrameBounds(
  document: PlayDocument,
  selection: readonly FieldItemRef[],
  projection: SvgProjection,
): FrameBounds | undefined {
  const points: SvgPoint[] = [];
  for (const item of selection) {
    if (item.kind === "player") {
      const player = document.players.find(({ id }) => id === item.id);
      if (player) points.push(projectCoordinate(player.position, projection));
    } else if (item.kind === "label") {
      const label = document.labels.find(({ id }) => id === item.id);
      if (label) points.push(projectCoordinate(label.position, projection));
    } else {
      const path = document.paths.find(({ id }) => id === item.id);
      for (const point of path?.points ?? []) {
        points.push(projectCoordinate(point, projection));
      }
      for (const branch of path?.branches ?? []) {
        for (const point of branch.points) {
          points.push(projectCoordinate(point, projection));
        }
      }
    }
  }
  if (points.length === 0) return undefined;
  return {
    minX: Math.min(...points.map(({ x }) => x)),
    minY: Math.min(...points.map(({ y }) => y)),
    maxX: Math.max(...points.map(({ x }) => x)),
    maxY: Math.max(...points.map(({ y }) => y)),
  };
}

/** What the line in hand is called, so Done and Cancel say what they end. */
function drawingNoun(kind: FieldDrawingKind, capital = false): string {
  const noun = {
    route: "route",
    motion: "motion",
    block: "block",
    zone: "zone drop",
    blitz: "blitz path",
  }[kind];
  return capital ? noun.charAt(0).toUpperCase() + noun.slice(1) : noun;
}

/**
 * Tools the interaction machine understands; the rest it never sees. The
 * Hand's presses are the field's before they reach it (ADR 0079).
 */
function interactionTool(tool: Tool): FieldInteractionContext["tool"] {
  return tool === "pan" ? "select" : tool;
}

/** The depth a route may reach without leaving the drawn frame. */
function fieldDepthWindow(projection: SvgProjection) {
  return {
    minDepthYards: unprojectPoint(
      { x: 0, y: projection.height - 6 },
      projection,
    ).depthYards,
    maxDepthYards: unprojectPoint({ x: 0, y: 6 }, projection).depthYards,
  };
}

/**
 * The handles on the one selected route: a circle on every break, an unseen
 * target in the middle of every segment to bend it, and the zone corner. Their
 * radii are viewBox units, which the editor draws at no more than one CSS
 * pixel each, so they stay constant on screen and their invisible hit areas
 * clear the 44 CSS px touch minimum (ADR 0016).
 */
function RouteHandles({
  branchIndex,
  onHandleDown,
  path,
  precise,
  projection,
  selectedNodeIndex,
  selectedSegmentIndex,
  zoom,
}: {
  /** Which line of the route carries the handles: a branch, or the main one. */
  branchIndex?: number;
  onHandleDown: (handle: FieldHandleRef, event: React.PointerEvent) => void;
  path: MovementPath;
  /** Whether the pointer in the Coach's hand is a precise one. */
  precise: boolean;
  projection: SvgProjection;
  selectedNodeIndex?: number;
  selectedSegmentIndex?: number;
  /** How many CSS pixels one frame unit is drawn at. */
  zoom: number;
}) {
  const target = handleTargetSize(zoom, precise);
  const line = lineOf(path, branchIndex);
  // A branch runs from the break it was split off at, so that point leads
  // the line and gives the first bend handle something to measure from.
  const branchOrigin =
    branchIndex === undefined
      ? undefined
      : path.points[path.branches[branchIndex]?.fromIndex ?? 0];
  const points = [...(branchOrigin ? [branchOrigin] : []), ...line].map(
    (point) => ({
      ...projectCoordinate(point, projection),
      control: point.control
        ? projectCoordinate(point.control, projection)
        : undefined,
    }),
  );
  // With a branch shown, index 0 is the main-line break it grows from, which
  // belongs to the main line and is not the branch's to move.
  const offset = branchOrigin ? 1 : 0;
  // An unsized drop shows its corner on the default bubble it is drawn with,
  // so the handle is where the Coach can already see the area.
  const coverage =
    path.kind === "zone" && path.style.ending === "bubble"
      ? (path.coverageArea ?? DEFAULT_ZONE_COVERAGE_RADII)
      : undefined;
  const zoneCenter = branchIndex === undefined ? points.at(-1) : undefined;

  /** The drawn shape of one segment, curve included. */
  const segmentPath = (index: number): string => {
    const from = points[index - 1]!;
    const to = points[index]!;
    return to.control
      ? `M ${from.x} ${from.y} Q ${to.control.x} ${to.control.y} ${to.x} ${to.y}`
      : `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  };
  // What the Coach has narrowed to: a whole branch, or one segment of the
  // main line. Either is drawn as a thick blue wash under the route.
  const highlighted =
    branchIndex !== undefined
      ? points.slice(1).map((_, index) => segmentPath(index + 1))
      : selectedSegmentIndex !== undefined && points[selectedSegmentIndex]
        ? [segmentPath(selectedSegmentIndex)]
        : [];

  return (
    <g className="route-handles">
      {highlighted.map((d, index) => (
        <path
          d={d}
          data-line-highlight={branchIndex === undefined ? "segment" : "branch"}
          fill="none"
          key={`highlight-${index}`}
          opacity={branchIndex === undefined ? 0.22 : 0.18}
          pointerEvents="none"
          stroke={SELECTION_BLUE}
          strokeLinecap="round"
          strokeWidth={9.5}
        />
      ))}
      {branchIndex === undefined
        ? path.branches.map((branch, index) => {
            const from = path.points[branch.fromIndex];
            if (!from) return null;
            const at = projectCoordinate(from, projection);
            // Where a choice route splits off. Clicking that line selects it.
            return (
              <circle
                cx={at.x}
                cy={at.y}
                data-branch-marker={index}
                fill={SELECTION_BLUE}
                key={`branch-${index}`}
                opacity={0.5}
                pointerEvents="none"
                r={3.5}
              />
            );
          })
        : null}
      {points.map((point, index) => {
        if (index === 0) return null;
        const previous = points[index - 1]!;
        // The bend handle sits where the segment actually passes, which for
        // a curved segment is the quadratic's own midpoint.
        const midpoint = point.control
          ? {
              x: (previous.x + 2 * point.control.x + point.x) / 4,
              y: (previous.y + 2 * point.control.y + point.y) / 4,
            }
          : { x: (previous.x + point.x) / 2, y: (previous.y + point.y) / 2 };
        // The segment square is not drawn for now; its target stays, so a
        // segment still bends from its middle.
        return (
          <g key={`control-${index}`}>
            <rect
              className="handle-target"
              data-control-handle={index}
              fill="transparent"
              height={target.control}
              onPointerDown={(event) =>
                onHandleDown(
                  {
                    kind: "control",
                    pathId: path.id,
                    pointIndex: index - offset,
                    ...(branchIndex === undefined ? {} : { branchIndex }),
                  },
                  event,
                )
              }
              width={target.control}
              x={midpoint.x - target.control / 2}
              y={midpoint.y - target.control / 2}
            >
              <title>Curve handle — drag to bend this segment</title>
            </rect>
          </g>
        );
      })}
      {points.map((point, index) => {
        if (branchOrigin && index === 0) return null;
        const active = selectedNodeIndex === index - offset;
        return (
          <g key={`node-${index}`}>
            {active ? (
              <circle
                cx={point.x}
                cy={point.y}
                fill="none"
                opacity={0.35}
                pointerEvents="none"
                r={10}
                stroke={SELECTION_BLUE}
                strokeWidth={1.5}
              />
            ) : null}
            <circle
              cx={point.x}
              cy={point.y}
              fill={active ? SELECTION_BLUE : "#FFFFFF"}
              pointerEvents="none"
              r={active ? 6.5 : 5}
              stroke={SELECTION_BLUE}
              strokeWidth={active ? 2 : 1.5}
            />
            <circle
              className="handle-target"
              cx={point.x}
              cy={point.y}
              data-node-handle={index - offset}
              fill="transparent"
              onPointerDown={(event) =>
                onHandleDown(
                  {
                    kind: "node",
                    pathId: path.id,
                    pointIndex: index - offset,
                    ...(branchIndex === undefined ? {} : { branchIndex }),
                  },
                  event,
                )
              }
              r={target.node}
            >
              <title>
                {index - offset === 0
                  ? "Start — drag to move"
                  : index === points.length - 1
                    ? "End — drag to move"
                    : `Break ${index - offset} — drag to move`}
              </title>
            </circle>
          </g>
        );
      })}
      {coverage && zoneCenter
        ? (() => {
            const corner = {
              x:
                zoneCenter.x +
                coverage.radiusLateralYards * projection.lateralPixelsPerYard,
              y:
                zoneCenter.y -
                coverage.radiusDepthYards * projection.depthPixelsPerYard,
            };
            return (
              <g>
                <rect
                  fill="#FFFFFF"
                  height={7}
                  pointerEvents="none"
                  rx={1.5}
                  stroke={SELECTION_BLUE}
                  strokeWidth={1.5}
                  width={7}
                  x={corner.x - 3.5}
                  y={corner.y - 3.5}
                />
                <rect
                  className="handle-target zone-handle"
                  data-zone-handle={path.id}
                  fill="transparent"
                  height={44}
                  onPointerDown={(event) =>
                    onHandleDown({ kind: "zone", pathId: path.id }, event)
                  }
                  width={44}
                  x={corner.x - 22}
                  y={corner.y - 22}
                >
                  <title>Drag to size the zone he owns</title>
                </rect>
              </g>
            );
          })()
        : null}
    </g>
  );
}

/** The size the renderer draws a man at, so a ghost of him is the same size. */
const GHOST_RADIUS_PX = 12;

/**
 * Where the men would stand if the Coach took the set his pointer is over.
 * Drawn in grey under the browser's own dim, so he can compare it with what
 * is on the field without leaving the list — the picture is the answer.
 */
function FormationGhost({
  formationId,
  formations,
  projection,
}: {
  formationId?: string;
  formations: readonly Formation[];
  projection: SvgProjection;
}) {
  // Both books hold Formations — a set is one, and a call is one with its
  // assignments beside it — so one ghost answers for either.
  const formation = formationId
    ? (formations.find(({ id }) => id === formationId) ??
      stockDefensiveCalls.find(
        ({ formation: value }) => value.id === formationId,
      )?.formation)
    : undefined;
  if (!formation) return null;
  return (
    <g
      className="formation-ghost"
      data-formation-ghost={formation.id}
      pointerEvents="none"
    >
      {formation.slots.map((slot) => {
        const at = projectCoordinate(slot.position, projection);
        return (
          <circle
            cx={at.x}
            cy={at.y}
            fill="none"
            key={slot.id}
            r={GHOST_RADIUS_PX}
            stroke="#8f8f8f"
            strokeWidth={1.5}
          />
        );
      })}
    </g>
  );
}

/**
 * Where a drag's readout sits: beside the man, on the side the field has
 * room for it, so a man dragged to the far sideline has it read on his
 * inside rather than cut off at the edge.
 */
function placeReadout(
  readout: { readonly position: Coordinate; readonly text: string },
  projection: SvgProjection,
) {
  const at = projectCoordinate(readout.position, projection);
  const width = readout.text.length * 6.5 + 16;
  const roomRight = at.x + 14 + width <= projection.width - 4;
  return {
    ...at,
    text: readout.text,
    width,
    left: roomRight ? 14 : -14 - width,
  };
}

/**
 * The transient layer of an in-flight gesture: snap guides, the depth
 * readout, and the marquee, drawn the way the original drew them.
 */
function FieldInteractionOverlay({
  drawing,
  gesture,
  projection,
}: {
  drawing?: FieldDrawingState;
  gesture: FieldGesture;
  projection: SvgProjection;
}) {
  if (drawing) {
    const drawn = drawing.points.map((point) => ({
      ...projectCoordinate(point, projection),
      control: point.control
        ? projectCoordinate(point.control, projection)
        : undefined,
    }));
    const cursor = projectCoordinate(drawing.cursor, projection);
    const commands = drawn.map((point, index) =>
      index === 0
        ? `M ${point.x} ${point.y}`
        : point.control
          ? `Q ${point.control.x} ${point.control.y} ${point.x} ${point.y}`
          : `L ${point.x} ${point.y}`,
    );
    // A stroke being traced is drawn as ink under the pointer, with no aim
    // line running ahead of it and no dot at each of its many samples.
    const tracing = drawing.strokeFrom !== undefined;
    return (
      <g className="drawing-overlay" pointerEvents="none">
        <path
          d={
            tracing
              ? commands.join(" ")
              : `${commands.join(" ")} L ${cursor.x} ${cursor.y}`
          }
          data-drawing-mode={drawing.mode}
          data-drawing-preview
          fill="none"
          stroke={SELECTION_BLUE}
          strokeDasharray={tracing ? undefined : "6 5"}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.5}
        />
        {drawn.map((point, index) =>
          drawing.points[index]?.traced ? null : (
            <circle
              cx={point.x}
              cy={point.y}
              fill={SELECTION_BLUE}
              key={`draw-point-${index}`}
              r={3}
            />
          ),
        )}
        {drawing.depthBuffer === "" ? null : (
          <text
            data-depth-buffer
            fill={SELECTION_BLUE}
            fontFamily="'Geist Mono', monospace"
            fontSize={11}
            x={cursor.x + 10}
            y={cursor.y - 10}
          >
            {`${drawing.depthBuffer} yds`}
          </text>
        )}
      </g>
    );
  }
  if (gesture.kind === "moving") {
    const readout = gesture.readout
      ? placeReadout(gesture.readout, projection)
      : undefined;
    return (
      <g className="interaction-overlay" pointerEvents="none">
        {gesture.guides.map((guide) => (
          <SnapGuideMark
            guide={guide}
            key={`${guide.axis}-${guide.source}-${guide.valueYards}`}
            projection={projection}
          />
        ))}
        {readout ? (
          <g
            data-move-readout
            transform={`translate(${readout.x} ${readout.y})`}
          >
            <rect
              fill="#171717"
              height={20}
              rx={4}
              width={readout.width}
              x={readout.left}
              y={-28}
            />
            <text
              fill="#FFFFFF"
              fontFamily="'Geist Mono', monospace"
              fontSize={11}
              textAnchor="middle"
              x={readout.left + readout.width / 2}
              y={-14}
            >
              {readout.text}
            </text>
          </g>
        ) : null}
      </g>
    );
  }
  if (gesture.kind === "marquee" && gesture.active) {
    const anchor = projectCoordinate(gesture.anchor, projection);
    const corner = projectCoordinate(gesture.corner, projection);
    return (
      <rect
        data-marquee
        fill="rgba(0,114,245,0.06)"
        height={Math.abs(corner.y - anchor.y)}
        pointerEvents="none"
        stroke={SELECTION_BLUE}
        strokeDasharray="4 3"
        strokeWidth={1}
        width={Math.abs(corner.x - anchor.x)}
        x={Math.min(anchor.x, corner.x)}
        y={Math.min(anchor.y, corner.y)}
      />
    );
  }
  return null;
}

/**
 * Overlay that re-renders from the live interaction snapshot, not from the
 * shell. A drag can therefore update guides, the marquee, and handles on
 * animation frames without rebuilding the committed FieldDiagram.
 */
function FieldLiveOverlay({
  document,
  formations,
  getZoom,
  onHandleDown,
  precise,
  previewFormationId,
  projection,
  store,
}: {
  document: PlayDocument;
  formations: readonly Formation[];
  getZoom: () => number;
  onHandleDown: (handle: FieldHandleRef, event: React.PointerEvent) => void;
  precise: boolean;
  previewFormationId?: string;
  projection: SvgProjection;
  store: {
    readonly subscribe: (listener: () => void) => () => void;
    readonly getSnapshot: () => FieldInteractionModel;
  };
}) {
  const model = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  const zoom = getZoom();
  const selection = pickedItems(model.pick);
  const part = routePart(model.pick);
  const selectedPathId =
    selection.length === 1 && selection[0]?.kind === "path"
      ? selection[0].id
      : undefined;
  const selectedPath =
    liveHandlePath(model.gesture) ??
    (selectedPathId
      ? document.paths.find(({ id }) => id === selectedPathId)
      : undefined);
  const selectedLabel =
    selection.length === 1 && selection[0]?.kind === "label"
      ? document.labels.find(({ id }) => id === selection[0]!.id)
      : undefined;
  const leader = selectedLabel?.leader
    ? projectCoordinate(selectedLabel.leader.endpoint, projection)
    : undefined;
  const handleShift = ((): string | undefined => {
    if (model.gesture.kind !== "moving" || !selectedPath) return undefined;
    if (
      !affectedLiveEntities(document, model.gesture.items).pathIds.includes(
        selectedPath.id,
      )
    ) {
      return undefined;
    }
    const delta = projectTranslation(model.gesture.translation, projection);
    return `translate(${delta.x} ${delta.y})`;
  })();

  return (
    <>
      <FieldInteractionOverlay
        drawing={model.drawing}
        gesture={model.gesture}
        projection={projection}
      />
      {selectedPath ? (
        <g transform={handleShift}>
          <RouteHandles
            branchIndex={part.branch}
            onHandleDown={onHandleDown}
            path={selectedPath}
            precise={precise}
            projection={projection}
            selectedNodeIndex={part.node}
            selectedSegmentIndex={part.segment}
            zoom={zoom}
          />
        </g>
      ) : null}
      <FormationGhost
        formationId={previewFormationId}
        formations={formations}
        projection={projection}
      />
      {leader && selectedLabel ? (
        <circle
          className="handle-target"
          cx={leader.x}
          cy={leader.y}
          data-leader-handle={selectedLabel.id}
          fill="transparent"
          onPointerDown={(event) =>
            onHandleDown({ kind: "leader", labelId: selectedLabel.id }, event)
          }
          r={22}
        >
          <title>Drag to point the leader line</title>
        </circle>
      ) : null}
    </>
  );
}

const labelBoxChoices: ReadonlyArray<{ box: TextLabel["box"]; name: string }> =
  [
    { box: "none", name: "None" },
    { box: "fill", name: "Fill" },
    { box: "outline", name: "Outline" },
  ];

const labelColorChoices: ReadonlyArray<TextLabel["color"]> = [
  "ink",
  "blue",
  "red",
  "yellow",
  "green",
  "orange",
  "gray",
];

/**
 * The original's Text panel, shown only while one label is selected. The
 * idle panels stay exactly as they were when nothing is — which is the state
 * every parity golden captures.
 */
function LabelInspector({
  backLabel,
  bare = false,
  label,
  onAppearance,
  onDelete,
  onDeselect,
  onRole,
  onText,
  onTextCommitted,
  text,
}: {
  /** Where the back arrow goes: the panel before this one, or the play. */
  backLabel?: string | undefined;
  /** Without its own heading — the phone sheet's head names it instead. */
  bare?: boolean;
  label: TextLabel;
  /** The draft the Coach is typing, which leads the committed text. */
  text: string;
  onAppearance: (appearance: LabelAppearance) => void;
  onDelete: () => void;
  onDeselect: () => void;
  onRole: (role: LabelRole) => void;
  onText: (text: string) => void;
  onTextCommitted: () => void;
}) {
  const boxed = label.box !== "none";
  // A note just placed says "5 Yds" until the Coach types over it, so its
  // text is selected for him: one gesture from the field to the note.
  const textField = useFocusWhenAsked("note-text", {
    id: label.id,
    select: true,
  });
  return (
    <div className="label-inspector">
      {bare ? null : (
        <div className="section-heading label-heading">
          <BackButton label={backLabel} onBack={onDeselect} />
          <span>Text</span>
        </div>
      )}
      <input
        aria-label="Label text"
        className="label-text"
        onBlur={onTextCommitted}
        onChange={(event) => onText(event.target.value)}
        ref={textField}
        spellCheck={false}
        value={text}
      />
      <span className="field-label">Belongs to</span>
      <div className="segments">
        {(["offense", "defense"] as const).map((unit) => (
          <button
            className={
              (label.unit ?? "offense") === unit ? "active" : undefined
            }
            key={unit}
            onClick={() => onAppearance({ unit })}
            type="button"
          >
            {unit === "offense" ? "Offense" : "Defense"}
          </button>
        ))}
      </div>
      <span className="field-label">Meaning</span>
      <div className="button-grid">
        {(Object.keys(labelRolePresets) as ReadonlyArray<LabelRole>).map(
          (role) => (
            <button
              className={label.role === role ? "active" : undefined}
              key={role}
              onClick={() => onRole(role)}
              type="button"
            >
              {labelRolePresets[role].name}
            </button>
          ),
        )}
      </div>
      <span className="field-label">Size</span>
      <div className="segments">
        {labelSizeChoices.map(({ name, size }) => (
          <button
            className={label.size === size ? "active" : undefined}
            key={name}
            onClick={() => onAppearance({ size })}
            type="button"
          >
            {name}
          </button>
        ))}
      </div>
      <span className="field-label">Box</span>
      <div className="segments">
        {labelBoxChoices.map(({ box, name }) => (
          <button
            className={label.box === box ? "active" : undefined}
            key={box}
            onClick={() => onAppearance({ box })}
            type="button"
          >
            {name}
          </button>
        ))}
      </div>
      {/* A boxed label's colour is its box; an unboxed one's is its text. */}
      <span className="field-label">{boxed ? "Box color" : "Text color"}</span>
      <div className="color-row">
        {labelColorChoices.map((color) => (
          <button
            aria-label={color}
            aria-pressed={(boxed ? label.boxColor : label.color) === color}
            className={
              (boxed ? label.boxColor : label.color) === color
                ? "swatch active"
                : "swatch"
            }
            key={color}
            onClick={() =>
              onAppearance(boxed ? { boxColor: color } : { color })
            }
            style={{ background: sceneColors[color] }}
            type="button"
          />
        ))}
      </div>
      <p>
        Boxed labels are for calls and reminders — a yellow fill for coaching
        notes like “MAX SPLIT +4”, a red outline for a decision like “YES / NO”.
      </p>
      <div className="help-row">
        <button className="danger" onClick={onDelete} type="button">
          Delete
        </button>
      </div>
    </div>
  );
}

/**
 * What the Coach calls each of a man's lines in his list (ADR 0080): what
 * it is, never how it is drawn — the field already shows that. A route is
 * his route or an alternate to it, numbered in the order he drew them, and
 * says how many ways it forks; the call it was drawn as is in the picker
 * beside it. A motion says its type and what he is doing at the snap.
 */
function lineName(
  path: MovementPath,
  index: number,
  assignment: string | undefined,
): string {
  if (defensiveLineKinds.has(path.kind)) {
    // A man call says man, not zone (issue #154).
    return assignment?.trim() || lineKindWord(path);
  }
  // A block drawn as a call is listed as that call (issue #156), so a
  // lineman's Drive and his neighbour's Reach are told apart in the list.
  if (path.kind === "block") return quickCallName(path) ?? "Block";
  if (path.kind === "motion") {
    return `${motionCallOf(path)?.name ?? "Motion"} · ${motionAtSnap(path)} at the snap`;
  }
  if (path.kind === "ball") return lineKindNames.ball;
  const stem = lineTitle(path, index);
  const forks = path.branches.length;
  return forks > 0
    ? `${stem} · ${forks} ${forks === 1 ? "choice" : "choices"}`
    : stem;
}

/**
 * What a line is, for the head of its own panel: Route, Alternate 1, Motion,
 * Block, Man. Whose it is stands beside it.
 */
function lineTitle(path: MovementPath, index: number): string {
  return path.kind === "route" && index > 0
    ? `Alternate ${index}`
    : lineKindWord(path);
}

/**
 * Every call a defender's line can be redrawn as, his own position's first:
 * the front's own calls first for a man on the line, then the gaps, then the
 * drops (issue #165). It depends on where he stands, so it is asked of the
 * Play.
 */
const assignmentCallsFor = (
  play: PlayDocument,
  player: Player,
): readonly { readonly key: string; readonly name: string }[] =>
  defensivePresetsFor(play, player).map(({ key, name }) => ({ key, name }));
/**
 * What a defender is offered when he is the one picked out: the calls his
 * own position plays, and — apart from them — the rest of the defense's. A
 * Mike is offered a Mike's calls, not the safeties' deep zones beside them.
 */
const assignmentOfferFor = (
  play: PlayDocument,
  player: Player,
): Readonly<
  Record<
    "own" | "other",
    readonly { readonly key: string; readonly name: string }[]
  >
> => {
  const { own, other } = defensiveCallsOfferedTo(play, player);
  return {
    own: own.map(({ key, name }) => ({ key, name })),
    other: other.map(({ key, name }) => ({ key, name })),
  };
};

/**
 * A catalogue as a grid of buttons, which is how the original offers one: the
 * Coach has already picked the man out, so the calls he could be given are
 * right there rather than behind a picker on a line he has not got yet.
 */
function QuickCallGrid({
  calls,
  columns = 2,
  heading,
  hint,
  kind,
  onApply,
  running,
}: {
  calls: readonly { readonly key: string; readonly name: string }[];
  /** Three across for the short route names, two for the calls. */
  columns?: 2 | 3;
  heading?: string;
  hint?: string;
  /** A route reshapes his stem; everything else is a whole call he is given. */
  kind: "route" | "line";
  onApply: (presetKey: string, kind: "route" | "line") => void;
  /** The calls he is already running. */
  running: ReadonlySet<string>;
}) {
  return (
    <>
      {heading ? <span className="section-heading">{heading}</span> : null}
      <div className={`button-grid${columns === 2 ? " pairs" : ""}`}>
        {calls.map(({ key, name }) => (
          <button
            aria-pressed={running.has(key)}
            className={running.has(key) ? "active" : undefined}
            key={key}
            onClick={() => onApply(key, kind)}
            title={
              kind === "route"
                ? `Run ${name} — drawn from his own stance`
                : running.has(key)
                  ? `Click again to take ${name} off him`
                  : `Give him ${name}`
            }
            type="button"
          >
            {name}
          </button>
        ))}
      </div>
      {hint === undefined ? null : <p>{hint}</p>}
    </>
  );
}

/**
 * The phone's quick tray: a row above the tools that offers what the Coach
 * could give the thing he has picked out, so a route is one tap on the glass
 * rather than a trip into the inspector sheet. It follows the editor — a man
 * gets the calls his kind can run, a line gets the calls it can be redrawn
 * as — and it is not there at all when nothing is picked, so the field keeps
 * the glass.
 */
function QuickTray({
  calls,
  heading,
  onApply,
  ref,
  running,
  title,
}: {
  calls: readonly { readonly key: string; readonly name: string }[];
  /** What the row offers, said short: Routes, Blocks, Assignments. */
  heading: string;
  onApply: (presetKey: string) => void;
  ref: Ref<HTMLElement>;
  /** The calls already on him, or the one this line was drawn as. */
  running: ReadonlySet<string>;
  /** Whom or what the row is for, said the way the Coach would. */
  title: string;
}) {
  return (
    <nav aria-label="Quick calls" className="quick-tray" ref={ref}>
      <span className="quick-tray-heading" title={title}>
        {heading}
      </span>
      {calls.map(({ key, name }) => (
        <button
          aria-pressed={running.has(key)}
          key={key}
          onClick={() => onApply(key)}
          title={`${name} — ${title}`}
          type="button"
        >
          {name}
        </button>
      ))}
    </nav>
  );
}

const receiverKindNames: Readonly<Record<ReceiverKind, string>> = {
  wide: "wide",
  slot: "slot",
  tight: "tight end",
  back: "back",
};

/** A receiver the way the Covers list says him: his letter, where he plays. */
function receiverName({ player, kind, side }: CoverableReceiver): string {
  const letter = player.label.trim() || "Receiver";
  return kind === "back"
    ? `${letter} — back`
    : `${letter} — ${receiverKindNames[kind]} ${side}`;
}

/**
 * The Covers row: a defender in man is matched to his man by the defense,
 * and the Coach can give him another — from the list, or by picking the
 * receiver on the field — or hand him back to the best match.
 */
function CoverRow({
  coverage,
  onCover,
  onPickCover,
  picking,
}: {
  coverage: PlayerCoverage;
  onCover: (receiverId: string | undefined) => void;
  onPickCover: () => void;
  picking: boolean;
}) {
  return (
    <div aria-label="Man coverage" className="cover-row" role="group">
      <span className="section-heading">Covers</span>
      <select
        aria-label="Covers"
        disabled={coverage.receivers.length === 0}
        onChange={(event) => onCover(event.target.value || undefined)}
        title="Who he covers. Best match gives him the receiver the defense would, and follows the offense when it changes"
        value={coverage.chosen ? (coverage.receiverId ?? "") : ""}
      >
        <option value="">{bestMatchName(coverage)}</option>
        {coverage.receivers.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
      <button
        aria-pressed={picking}
        disabled={coverage.receivers.length === 0}
        onClick={onPickCover}
        title="Pick his man on the field — esc cancels"
        type="button"
      >
        Pick on field
      </button>
      <p data-coverage-scheme={coverage.scheme?.name}>
        {coverageNote(coverage)}
      </p>
    </div>
  );
}

/**
 * One of a man's lines in his list (ADR 0080). The row itself opens the
 * line's panel — the whole name is the way in, not a small Edit beside it —
 * with the calls the line can be redrawn as and the way to take it off him
 * after it.
 */
function LineRow({
  line,
  onApplyPreset,
  onHoverLine,
  onRemoveLine,
  onSelectLine,
}: {
  line: PlayerLine;
  onApplyPreset: (pathId: string, presetKey: string) => void;
  /** Lights the line on the field while a mouse is over its row. */
  onHoverLine: (pathId: string, hovering: boolean) => void;
  onRemoveLine: (pathId: string) => void;
  onSelectLine: (pathId: string) => void;
}) {
  // Opening the line or deleting it takes the row away under the pointer,
  // and no pointerleave comes after it — the light goes with the row.
  useEffect(() => () => onHoverLine(line.id, false), [line.id, onHoverLine]);
  return (
    <div
      className="line-row"
      onPointerEnter={(event) => {
        // A finger's tap is a choice, not a look: only a pointer that can
        // hover lights the line.
        if (event.pointerType !== "touch") onHoverLine(line.id, true);
      }}
      onPointerLeave={() => onHoverLine(line.id, false)}
    >
      <button
        aria-label={`Edit ${line.name}`}
        className="line-open"
        onClick={() => onSelectLine(line.id)}
        title="Open this line"
        type="button"
      >
        <span className="line-name">{line.name}</span>
        <span aria-hidden="true" className="line-chevron">
          ›
        </span>
      </button>
      {line.presets.length > 0 ? (
        <select
          aria-label={`Quick call for ${line.name}`}
          onChange={(event) => {
            if (event.target.value === "") return;
            onApplyPreset(line.id, event.target.value);
          }}
          title="Redraw this line as one of the calls it can be"
          value={line.preset ?? ""}
        >
          <option value="">Quick call…</option>
          {line.presets.map(({ key, name }) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      ) : null}
      <button
        aria-label={`Delete ${line.name}`}
        className="remove"
        onClick={() => onRemoveLine(line.id)}
        title={
          line.kind === "motion"
            ? "Take this motion off him"
            : "Delete this option"
        }
        type="button"
      >
        ×
      </button>
    </div>
  );
}

/** One of a man's lines, as his panel lists it. */
interface PlayerLine {
  readonly id: string;
  readonly kind: MovementPath["kind"];
  readonly name: string;
  /** The calls that belong to this kind of line, if it has any. */
  readonly presets: readonly {
    readonly key: string;
    readonly name: string;
  }[];
  /** Which call off the tree it was last drawn as, if it was. */
  readonly preset?: string;
}

/**
 * The Player panel (ADR 0058, ADR 0080): the man himself, then what he does
 * in the order he does it — his pre-snap motion, then only the kind of
 * assignment that pertains to him: his route and its alternates for a
 * receiver or back, blocking for a lineman, a call for a defender — with
 * the quick calls he can be given right there, and how he is drawn folded
 * under Appearance. Nothing about the play, the formation or the field
 * lives here.
 */
function PlayerInspector({
  activePresets,
  assignmentCalls,
  backLabel,
  bare = false,
  coverage,
  freeDraw,
  scopeBadge,
  lines,
  onAddAlternate,
  onAddMotion,
  onApplyPreset,
  onAppearance,
  onCover,
  onHoverLine,
  onDeselect,
  onDraw,
  onFlip,
  onFreeDraw,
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
  mark,
  text,
}: {
  /** Every call he is already running, so a button can say so. */
  activePresets: ReadonlySet<string>;
  /** What a defender's own position plays, in the order he is offered it. */
  assignmentCalls: readonly { readonly key: string; readonly name: string }[];
  /** The rest of the defense's calls, folded away under his own. */
  otherAssignmentCalls: readonly {
    readonly key: string;
    readonly name: string;
  }[];
  /** Where the back arrow goes: the panel before this one, or the play. */
  backLabel?: string | undefined;
  /** Without its own heading — the phone sheet's head names him instead. */
  bare?: boolean;
  /** Whom his man call follows, while he is in man (ADR 0060). */
  coverage?: PlayerCoverage;
  /** Gives him the receiver picked, or the best match when there is none. */
  onCover: (receiverId: string | undefined) => void;
  /** Picks his receiver on the field instead, the way Arc Play Flag does. */
  onPickCover: () => void;
  pickingCover: boolean;
  /** Start a line of this kind by hand from his stance (ADR 0052). */
  onDraw: (kind: FieldDrawingKind) => void;
  /** Whether a line by hand is traced under the pointer or clicked in breaks. */
  freeDraw: boolean;
  onFreeDraw: (enabled: boolean) => void;
  lines: readonly PlayerLine[];
  onAddAlternate: () => void;
  /** Gives him a motion of this type, drawn from his stance (ADR 0080). */
  onAddMotion: (key: string) => void;
  onApplyPreset: (pathId: string, presetKey: string) => void;
  onAppearance: (appearance: PlayerAppearance) => void;
  /** Lights one of his lines on the field while its row is hovered. */
  onHoverLine: (pathId: string, hovering: boolean) => void;
  onDeselect: () => void;
  onFlip: () => void;
  onQuickCall: (presetKey: string, kind: "route" | "line") => void;
  onRemoveLine: (pathId: string) => void;
  onSelectLine: (pathId: string) => void;
  onText: (field: "label" | "sublabel", value: string) => void;
  onTextCommitted: (field: "label" | "sublabel") => void;
  onToggle: (id: string) => void;
  open: Readonly<Record<string, boolean>>;
  player: Player;
  /** He takes the snap: he drops, fakes and hands off rather than runs routes. */
  quarterback: boolean;
  /** What he plays, said the way the roster says it: Tight end, Mike. */
  role: string;
  /** His letter, or the spot he plays when he has none (LT, C). */
  mark?: string;
  text: Readonly<Record<"label" | "sublabel", string>>;
  scopeBadge?: string;
}) {
  const lineman = isLineman(player);
  const defense = player.unit === "defense";
  // A receiver or a back runs routes; the quarterback is given calls.
  const runner = !defense && !lineman && !quarterback;
  const heading =
    defense || quarterback ? "Assignments" : lineman ? "Blocking" : "Route";
  // What he does before the snap, and what he does after it.
  const motions = lines.filter(({ kind }) => kind === "motion");
  const assigned = lines.filter(({ kind }) => kind !== "motion");
  const nothingYet = defense
    ? "No assignment yet. Pick one below, or draw his zone drop or blitz path from here."
    : lineman
      ? "No block yet. Pick one below, or draw one from here."
      : quarterback
        ? "No assignment yet. Pick a drop, a fake or a run below, or draw his path from here."
        : "No route yet. Pick one below, or draw one from here.";
  const drawChoices = drawChoicesFor(player);
  // The quarterback is given one call: with a line already on him, a route
  // drawn by hand would be a second one beside it (ADR 0086).
  const hasCall = quarterback && lines.some(({ kind }) => kind === "route");
  const symbolName =
    playerSymbolChoices.find(({ symbol }) => symbol === player.symbol)?.name ??
    player.symbol;
  const fillName =
    playerFillChoices.find(({ fill }) => fill === player.fill)?.name ??
    player.fill;
  const letter = player.label.trim();
  const quickBlocksSummary = quickBackBlockCalls
    .slice(0, 4)
    .map(({ name }) => name)
    .join(" · ");
  // Folded, the other positions' calls say the one he is running, so a
  // corner sent through a gap still reads as sent; otherwise what is there.
  const otherAssignmentsRunning = otherAssignmentCalls.filter(({ key }) =>
    activePresets.has(key),
  );
  const otherAssignmentsSummary = (
    otherAssignmentsRunning.length > 0
      ? otherAssignmentsRunning
      : otherAssignmentCalls.slice(0, 4)
  )
    .map(({ name }) => name)
    .join(" · ");

  return (
    <div className="label-inspector player-inspector">
      {bare ? null : (
        <div className="section-heading label-heading player-heading">
          <BackButton label={backLabel} onBack={onDeselect} />
          <span aria-hidden="true" className="player-chip">
            {mark ?? letter}
          </span>
          <span className="player-role">{role || "Player"}</span>
          {scopeBadge ? <span className="scope-tag">{scopeBadge}</span> : null}
          <span className="unit-tag" data-unit={player.unit}>
            {unitName(player.unit)}
          </span>
        </div>
      )}
      <div className="player-name-row">
        <input
          aria-label="Letter"
          className="player-letter"
          onBlur={() => onTextCommitted("label")}
          onChange={(event) => onText("label", event.target.value)}
          placeholder="X"
          spellCheck={false}
          value={text.label}
        />
        <input
          aria-label="Tag under"
          onBlur={() => onTextCommitted("sublabel")}
          onChange={(event) => onText("sublabel", event.target.value)}
          placeholder="Tag under — FLAT, STICK…"
          spellCheck={false}
          value={text.sublabel}
        />
      </div>
      {runner || motions.length > 0 ? (
        <>
          <span className="section-heading">Pre-snap motion</span>
          {motions.length > 0 ? (
            <div className="line-list">
              {motions.map((line) => (
                <LineRow
                  key={line.id}
                  line={line}
                  onApplyPreset={onApplyPreset}
                  onHoverLine={onHoverLine}
                  onRemoveLine={onRemoveLine}
                  onSelectLine={onSelectLine}
                />
              ))}
            </div>
          ) : (
            <div
              aria-label="Add a pre-snap motion"
              className="button-grid fives"
              role="group"
            >
              {motionCalls.map((call) => (
                <button
                  key={call.key}
                  onClick={() => onAddMotion(call.key)}
                  title={`${call.about} — drawn from his stance`}
                  type="button"
                >
                  {call.name}
                </button>
              ))}
            </div>
          )}
        </>
      ) : null}
      <span className="section-heading">{heading}</span>
      {assigned.length === 0 ? (
        <p>{nothingYet}</p>
      ) : (
        <div className="line-list">
          {assigned.map((line) => (
            <LineRow
              key={line.id}
              line={line}
              onApplyPreset={onApplyPreset}
              onHoverLine={onHoverLine}
              onRemoveLine={onRemoveLine}
              onSelectLine={onSelectLine}
            />
          ))}
        </div>
      )}
      {runner && assigned.length > 0 ? (
        // Another call he could run goes with the ones he has, not at the
        // foot of the panel under the quick calls. The quarterback is given
        // one call, not a tree to choose from, so he has none (ADR 0086).
        <div className="help-row alternate-row">
          <button className="alternate" onClick={onAddAlternate} type="button">
            + Alternate route
          </button>
          <Hint about="alternates and choices">
            An <strong>alternate</strong> starts over at his stance: a different
            call he could be asked to run, drawn dotted. A{" "}
            <strong>choice</strong> stays inside one stem — he runs it, then
            reads and forks. Open a line to add one.
          </Hint>
        </div>
      ) : null}
      <div className="draw-row" role="group" aria-label="Draw by hand">
        <span className="section-heading">Draw</span>
        {drawChoices.map((choice) => (
          <button
            disabled={hasCall && choice.kind === "route"}
            key={choice.kind}
            onClick={() => onDraw(choice.kind)}
            title={
              hasCall && choice.kind === "route"
                ? "He has his call — pick another below to replace it, or delete it to draw his own"
                : `Draw his ${choice.label.toLowerCase()} from his stance — ${choice.shortcut}, then ${
                    freeDraw
                      ? "draw it on the field with the pointer held down; lifting finishes"
                      : "click the field for each break, or drag from the end of the line to draw it by hand; Done or Enter finishes"
                  }`
            }
            type="button"
          >
            {choice.label}
            <kbd aria-hidden="true">{choice.shortcut}</kbd>
          </button>
        ))}
        <button
          // A switch, not another line: on, every line by hand — these
          // buttons, the keys and the blue dot — is traced under the pointer
          // and finished the moment it lifts; off, each click is a break.
          aria-checked={freeDraw}
          className="draw-mode"
          onClick={() => onFreeDraw(!freeDraw)}
          role="switch"
          title={
            freeDraw
              ? "Free draw is on: trace his line with the pointer held down; lifting finishes it. Switch off to click each break"
              : "Free draw is off: click each break, or drag from the blue dot or the end of the line to draw it by hand. Switch on to trace every line and finish it when the pointer lifts"
          }
          type="button"
        >
          Free draw
        </button>
      </div>
      {lines.length > 0 && (
        <div className="help-row">
          <button
            onClick={onFlip}
            title="Mirror every line he has about his stance"
            type="button"
          >
            {defense || quarterback
              ? "Flip his assignments"
              : lineman
                ? "Flip his block"
                : "Flip his routes"}
          </button>
        </div>
      )}
      {runner && (
        <QuickCallGrid
          calls={routePresetNames}
          columns={3}
          heading="Quick routes"
          kind="route"
          onApply={onQuickCall}
          running={activePresets}
        />
      )}
      {quarterback && (
        <>
          <QuickCallGrid
            calls={quarterbackPassCalls}
            heading="Quick pass calls"
            kind="route"
            onApply={onQuickCall}
            running={activePresets}
          />
          <QuickCallGrid
            calls={quarterbackRunCalls}
            heading="Quick run calls"
            hint="Each is drawn from where he takes the snap, and a drop is shorter from the gun, where he is already deep. A fake, handoff or read opens to the side the run is going."
            kind="route"
            onApply={onQuickCall}
            running={activePresets}
          />
        </>
      )}
      {runner && (
        // A back or a tight end blocks too, but it is the second thing he is
        // asked for, so the calls fold until they are wanted.
        <Disclosure
          id="player-quick-blocks"
          onToggle={onToggle}
          open={open["player-quick-blocks"] ?? false}
          summary={quickBlocksSummary}
          title="Quick blocks"
        >
          <QuickCallGrid
            calls={quickBackBlockCalls}
            hint="Backs and tight ends block too — a block sits alongside his route rather than replacing it. From the backfield a kick-out or lead heads upfield to the play-side edge."
            kind="line"
            onApply={onQuickCall}
            running={activePresets}
          />
        </Disclosure>
      )}
      {lineman && (
        <QuickCallGrid
          calls={quickBlockCalls}
          heading="Quick blocks"
          hint="Bar endings for contact, dashed for a pull — a pull or trap runs to the play side the down blocks and the ball carrier show. A tick where he chips before releasing. Click the one he has to take it off."
          kind="line"
          onApply={onQuickCall}
          running={activePresets}
        />
      )}
      {defense && (
        <QuickCallGrid
          calls={assignmentCalls}
          heading="Quick assignments"
          hint="Coverage drops draw dashed to a zone bubble, man dotted, blitz solid red, stunt orange. Each one replaces what he was doing and names it under the line."
          kind="line"
          onApply={onQuickCall}
          running={activePresets}
        />
      )}
      {defense && coverage ? (
        <CoverRow
          coverage={coverage}
          onCover={onCover}
          onPickCover={onPickCover}
          picking={pickingCover}
        />
      ) : null}
      {defense && otherAssignmentCalls.length > 0 ? (
        // The panel is about the man picked out, so the grid above is what
        // his position plays. The rest of the defense's calls are still his
        // to be given, folded until the scheme asks for one.
        <Disclosure
          id="player-other-assignments"
          onToggle={onToggle}
          open={open["player-other-assignments"] ?? false}
          summary={otherAssignmentsSummary}
          title="Other assignments"
        >
          <QuickCallGrid
            calls={otherAssignmentCalls}
            hint="What the rest of the defense plays — his when the call asks for it, like a corner sent through a gap or a lineman dropped off the front."
            kind="line"
            onApply={onQuickCall}
            running={activePresets}
          />
        </Disclosure>
      ) : null}
      {lineman && (
        <p>
          One block per lineman. Select the line and drag its break to set where
          contact happens.
        </p>
      )}
      <Disclosure
        id="player-appearance"
        onToggle={onToggle}
        open={open["player-appearance"] ?? false}
        summary={`${symbolName} · ${fillName} · ${player.color}`}
        title="Appearance"
      >
        <div className="symbol-row">
          {playerSymbolChoices.map((choice) => (
            <button
              aria-label={choice.name}
              aria-pressed={player.symbol === choice.symbol}
              className={player.symbol === choice.symbol ? "active" : undefined}
              key={choice.symbol}
              onClick={() => onAppearance({ symbol: choice.symbol })}
              title={choice.name}
              type="button"
            >
              <span aria-hidden="true">{choice.glyph}</span>
            </button>
          ))}
        </div>
        <span className="field-label">Fill</span>
        <div className="segments">
          {playerFillChoices.map((choice) => (
            <button
              className={player.fill === choice.fill ? "active" : undefined}
              key={choice.fill}
              onClick={() => onAppearance({ fill: choice.fill })}
              type="button"
            >
              {choice.name}
            </button>
          ))}
        </div>
        <span className="field-label">Color</span>
        <div className="color-row">
          {routeColorChoices.map((color) => (
            <button
              aria-label={color}
              aria-pressed={player.color === color}
              className={player.color === color ? "swatch active" : "swatch"}
              key={color}
              onClick={() => onAppearance({ color })}
              style={{ background: sceneColors[color] }}
              type="button"
            />
          ))}
        </div>
      </Disclosure>
    </div>
  );
}

/**
 * The original's Route panel. What it changes follows what the Coach has
 * picked out: a segment takes the line style on its own, a branch takes it
 * for that line, and otherwise the whole route does. The coaching — read,
 * assignment, conversion, note — comes first; how the line is drawn and when
 * it runs fold away under Appearance and Advanced (issue #64).
 */
function RouteInspector({
  backLabel,
  bare = false,
  branchIndex,
  coaching,
  forks = true,
  lineTitle,
  ownerLetter,
  scopeBadge,
  nodeIndex,
  onAddChoice,
  onCoaching,
  onCoachingCommitted,
  onDelete,
  onDeselect,
  onFlip,
  onKind,
  onRemoveChoice,
  onStraighten,
  onStyle,
  onTiming,
  onTimingCommitted,
  onToggle,
  open,
  path,
  kinds,
  quickCalls,
  segmentIndex,
  timing,
}: {
  /** Where the back arrow goes: the panel before this one, or the play. */
  backLabel?: string | undefined;
  /** Without its own heading — the phone sheet's head names it instead. */
  bare?: boolean;
  branchIndex?: number;
  /**
   * The calls off the tree this route can be redrawn as, the same grids his
   * own panel offers: a route and its alternate are both his to shape, so a
   * new alternate is given a call where it lands rather than through a
   * dropdown back in his panel. Absent for a line that is not a route.
   */
  quickCalls?: {
    readonly groups: readonly {
      readonly heading: string;
      readonly calls: readonly {
        readonly key: string;
        readonly name: string;
      }[];
      readonly columns?: 2 | 3;
    }[];
    readonly onApply: (presetKey: string) => void;
  };
  coaching: Readonly<Record<RouteCoachingField, string>>;
  /**
   * Whether a route of his can fork into a choice. A quarterback's line is
   * his whole call — a drop, a boot, a handoff — not a stem he reads off
   * (ADR 0086).
   */
  forks?: boolean;
  /** What the line is: Route, Alternate 1, Block, Man. */
  lineTitle?: string;
  /** Whose line it is. */
  ownerLetter?: string;
  scopeBadge?: string;
  nodeIndex?: number;
  onAddChoice: () => void;
  onCoaching: (field: RouteCoachingField, value: string) => void;
  onCoachingCommitted: (field: RouteCoachingField) => void;
  onDelete: () => void;
  onDeselect: () => void;
  onFlip: () => void;
  onKind: (kind: MovementPath["kind"]) => void;
  onRemoveChoice: () => void;
  onStraighten: () => void;
  onStyle: (style: Partial<MovementPath["style"]>) => void;
  onTiming: (field: RouteTimingField, value: string) => void;
  onTimingCommitted: (field: RouteTimingField) => void;
  onToggle: (id: string) => void;
  open: Readonly<Record<string, boolean>>;
  path: MovementPath;
  segmentIndex?: number;
  timing: Readonly<Record<RouteTimingField, string>>;
  /**
   * What this line can still be turned into — a back's route can become the
   * ball's flight, a defender's drop a blitz or a stunt, and a receiver's
   * route or a lineman's block only ever what it is (ADR 0080). With nothing
   * else to offer, no picker is shown.
   */
  kinds: readonly MovementPath["kind"][];
}) {
  // With no break picked, a choice forks off the end, which is where the
  // original puts it too.
  const lastNode = path.points.length - 1;
  const forkAt = Math.max(0, Math.min(lastNode, nodeIndex ?? lastNode));
  const nodeName =
    forkAt === 0
      ? "the start"
      : forkAt === lastNode
        ? "the end"
        : `break ${forkAt}`;
  const line =
    branchIndex === undefined
      ? path.points
      : (path.branches[branchIndex]?.points ?? path.points);
  const style =
    branchIndex === undefined
      ? path.style
      : (path.branches[branchIndex]?.style ?? path.style);
  // With a segment picked out, its own override is what the buttons reflect.
  const shownLine =
    segmentIndex !== undefined
      ? (line[segmentIndex]?.segmentStyle?.line ?? style.line)
      : style.line;
  const shownEnding =
    segmentIndex !== undefined
      ? (line[segmentIndex]?.segmentStyle?.ending ?? style.ending)
      : style.ending;
  // The head says what the panel is narrowed to, when it is: with the whole
  // line picked there is nothing to add to its name (ADR 0080).
  const scope =
    segmentIndex !== undefined
      ? `Segment ${segmentIndex}`
      : branchIndex !== undefined
        ? `Branch ${branchIndex + 1}`
        : undefined;
  const lineName =
    lineStyleChoices.find((choice) => choice.line === shownLine)?.name ??
    shownLine;
  const endingName =
    endingChoices.find((choice) => choice.ending === shownEnding)?.name ??
    shownEnding;
  // What the fields show is always a number — the default when the Coach has
  // set none — so whether timing is set is read off the line itself.
  const timed = path.timing !== undefined;
  // A read number, a conversion and a choice are a route's: the quarterback
  // reads receivers, not blocks or drops. One already written on a line that
  // was since retyped stays in view, so it can be cleared.
  const isRoute = path.kind === "route";
  const forkable = isRoute && forks;
  const showRead = isRoute || coaching.readOrder !== "";
  const showConversion = isRoute || coaching.conversion !== "";
  const bent = line.some(({ control }) => control !== undefined);
  const kindName = lineKindWord(path);

  return (
    <div className="label-inspector route-inspector">
      {bare ? null : (
        <LineHeading
          backLabel={backLabel}
          onDeselect={onDeselect}
          owner={ownerLetter}
          scope={scope}
          scopeBadge={scopeBadge}
          title={lineTitle ?? kindName}
        />
      )}
      {kinds.length > 1 ? (
        <div aria-label="Kind of line" className="segments" role="group">
          {kinds.map((kind) => (
            <button
              aria-pressed={path.kind === kind}
              className={path.kind === kind ? "active" : undefined}
              key={kind}
              onClick={() => onKind(kind)}
              type="button"
            >
              {lineKindNames[kind]}
            </button>
          ))}
        </div>
      ) : null}
      <span className="section-heading">
        Coaching
        <Hint about="coaching">
          {showRead && showConversion
            ? "Read number, assignment and conversion print on the field. "
            : showRead
              ? "Read number and assignment print on the field. "
              : showConversion
                ? "Assignment and conversion print on the field. "
                : "The assignment prints on the field. "}
          The note prints when Show on field → Notes is on. All of it rides
          along with the line — through mirror, duplicate and save.
        </Hint>
      </span>
      <div className="coaching-row">
        {showRead ? (
          <label className="read-field">
            <span>Read</span>
            <input
              inputMode="numeric"
              onBlur={() => onCoachingCommitted("readOrder")}
              onChange={(event) =>
                onCoaching(
                  "readOrder",
                  event.target.value.replaceAll(/\D/g, "").slice(0, 2),
                )
              }
              spellCheck={false}
              value={coaching.readOrder}
            />
          </label>
        ) : null}
        <input
          aria-label="Assignment"
          maxLength={ROUTE_COACHING_LIMITS.assignment}
          onBlur={() => onCoachingCommitted("assignment")}
          onChange={(event) => onCoaching("assignment", event.target.value)}
          placeholder="Assignment — STICK"
          spellCheck={false}
          value={coaching.assignment}
        />
      </div>
      {showConversion ? (
        <input
          aria-label="Conversion"
          maxLength={ROUTE_COACHING_LIMITS.conversion}
          onBlur={() => onCoachingCommitted("conversion")}
          onChange={(event) => onCoaching("conversion", event.target.value)}
          placeholder="Conversion — vs man / vs zone"
          spellCheck={false}
          value={coaching.conversion}
        />
      ) : null}
      <input
        aria-label="Coaching note"
        maxLength={ROUTE_COACHING_LIMITS.coachingNote}
        onBlur={() => onCoachingCommitted("coachingNote")}
        onChange={(event) => onCoaching("coachingNote", event.target.value)}
        placeholder="Coaching note"
        spellCheck={false}
        value={coaching.coachingNote}
      />
      <div className="help-row">
        {forkable ? (
          <button
            disabled={!canAddRouteChoice(path, forkAt)}
            onClick={onAddChoice}
            title={
              canAddRouteChoice(path, forkAt)
                ? undefined
                : `${MAX_ROUTE_CHOICES_PER_BREAK} choices is the most one break takes`
            }
            type="button"
          >
            + Choice at {nodeName}
          </button>
        ) : null}
        <button
          onClick={onFlip}
          title="Mirror this line about where it starts — turns it in the other direction without redrawing"
          type="button"
        >
          Flip
        </button>
        {/* A line with no bends in it has nothing to straighten. */}
        {bent ? (
          <button onClick={onStraighten} type="button">
            Straighten
          </button>
        ) : null}
        {forkable ? (
          <Hint about="choices">
            A <strong>choice</strong> forks this same stem at the break you
            picked — one release, then he reads. For a whole second line off his
            stance, use <strong>+ Alternate route</strong> in his own panel.
          </Hint>
        ) : null}
      </div>
      {branchIndex === undefined ? undefined : (
        <div className="help-row">
          <button className="danger" onClick={onRemoveChoice} type="button">
            Remove this choice
          </button>
        </div>
      )}
      {/*
        A call redraws the whole stem, so it is offered while the whole line
        is what is picked — not with a choice narrowed to, which it would
        reshape out from under.
      */}
      {quickCalls && branchIndex === undefined
        ? quickCalls.groups.map((group) => (
            <QuickCallGrid
              calls={group.calls}
              columns={group.columns}
              heading={group.heading}
              key={group.heading}
              kind="route"
              onApply={(key) => quickCalls.onApply(key)}
              running={new Set(path.preset === undefined ? [] : [path.preset])}
            />
          ))
        : null}
      <Disclosure
        id="route-appearance"
        onToggle={onToggle}
        open={open["route-appearance"] ?? false}
        summary={`${lineName} · ${endingName} · ${style.color}`}
        title="Appearance"
      >
        <span className="field-label">Line</span>
        <div className="button-grid">
          {lineStyleChoices.map((choice) => (
            <button
              // The glyph is the picture of the line; the name is what it is.
              // Without this a screen reader announces "– –".
              aria-label={choice.name}
              className={shownLine === choice.line ? "active" : undefined}
              key={choice.line}
              onClick={() => onStyle({ line: choice.line })}
              title={choice.name}
              type="button"
            >
              <span aria-hidden="true">{choice.glyph}</span>
            </button>
          ))}
        </div>
        <span className="field-label">Ending</span>
        <div className="button-grid">
          {endingChoices.map((choice) => (
            <button
              className={shownEnding === choice.ending ? "active" : undefined}
              key={choice.ending}
              onClick={() => onStyle({ ending: choice.ending })}
              type="button"
            >
              {choice.name}
            </button>
          ))}
        </div>
        <span className="field-label">Color</span>
        <div className="color-row">
          {routeColorChoices.map((color) => (
            <button
              aria-label={color}
              aria-pressed={style.color === color}
              className={style.color === color ? "swatch active" : "swatch"}
              key={color}
              onClick={() => onStyle({ color })}
              style={{ background: sceneColors[color] }}
              type="button"
            />
          ))}
        </div>
        <p>
          The ending carries the coaching. Arrow means run through, a dot means
          throttle down and sit, a bar is a block.
        </p>
      </Disclosure>
      <Disclosure
        id="route-advanced"
        onToggle={onToggle}
        open={open["route-advanced"] ?? false}
        summary={timed ? "Timing set" : "Timing · delete"}
        title="Advanced"
      >
        <span className="section-heading">Timing</span>
        <div className="timing-row">
          <label className="read-field">
            <span>Delay</span>
            <input
              aria-label="Delay"
              inputMode="decimal"
              onBlur={() => onTimingCommitted("delay")}
              onChange={(event) => onTiming("delay", event.target.value)}
              spellCheck={false}
              value={timing.delay}
            />
          </label>
          <label className="read-field">
            <span>Speed</span>
            <input
              aria-label="Speed"
              inputMode="decimal"
              onBlur={() => onTimingCommitted("speed")}
              onChange={(event) => onTiming("speed", event.target.value)}
              spellCheck={false}
              value={timing.speed}
            />
          </label>
          <label className="read-field">
            <span>Hold</span>
            <input
              aria-label="Hold"
              inputMode="decimal"
              onBlur={() => onTimingCommitted("hold")}
              onChange={(event) => onTiming("hold", event.target.value)}
              spellCheck={false}
              value={timing.hold}
            />
          </label>
        </div>
        <p>
          Delay is beats after the snap. Hold is how long he sits down at the
          end.
        </p>
        <div className="help-row">
          <button className="danger" onClick={onDelete} type="button">
            Delete this {kindName.toLowerCase()}
          </button>
        </div>
      </Disclosure>
    </div>
  );
}

/** How many panels back the back arrow remembers. */
const PANEL_TRAIL_LIMIT = 20;

/** The same one thing on the field, or nothing either time. */
function sameFieldItem(
  a: FieldItemRef | undefined,
  b: FieldItemRef | undefined,
): boolean {
  return a?.kind === b?.kind && a?.id === b?.id;
}

/** What one Reset button would put a side of the ball back in. */
interface AlignmentResetOption {
  readonly name: string;
  /** Whether pressing it would move anyone. */
  readonly available: boolean;
}

/**
 * The resets a side of the ball offers: back to the set or call the Play
 * remembers for it, if there is one, and to the base alignment.
 */
interface SideResets {
  readonly chosen?: AlignmentResetOption;
  readonly base: AlignmentResetOption;
}

/**
 * Putting one side back, under its picker. The row appears once the Play
 * remembers a set or call for that side and stays, so the inspector does not
 * jump the moment a man is dragged; each button is grey when it would move
 * nobody. A Play drawn by hand reaches base from the palette, which is also
 * what keeps the untouched starter Play's inspector as the original drew it.
 */
function ResetRow({
  onReset,
  resets,
  side,
}: {
  onReset: (side: PlayerSideOfBall, target: AlignmentResetTarget) => void;
  resets: SideResets;
  side: PlayerSideOfBall;
}) {
  const { base, chosen } = resets;
  if (!chosen) return null;
  const lines = side === "defense" ? "drops" : "routes";
  return (
    <div className="segment-row reset-row">
      <span>Reset to</span>
      <div className="segments">
        <button
          aria-label={`Reset ${side} to ${chosen.name}`}
          disabled={!chosen.available}
          onClick={() => onReset(side, "chosen")}
          title={
            chosen.available
              ? `Put the ${side} back in ${chosen.name} — each man keeps his ${lines}`
              : `Every man already stands where ${chosen.name} puts him`
          }
          type="button"
        >
          {chosen.name}
        </button>
        <button
          aria-label={`Reset ${side} to base — ${base.name}`}
          disabled={!base.available}
          onClick={() => onReset(side, "base")}
          title={
            base.available
              ? `Put the ${side} in the base ${side === "defense" ? "call" : "formation"}, ${base.name} — each man keeps his ${lines}`
              : `Every man already stands where ${base.name} puts him`
          }
          type="button"
        >
          Base
        </button>
      </div>
    </div>
  );
}

/**
 * What a Clear took, said back to the Coach (issue #153): how many men, lines
 * and labels went, and the names that went with the lines. A concept's job
 * or a route's own name is the line's (ADR 0064), so it leaves with the line
 * rather than reading DIG over a man with nothing drawn — and the toast is
 * where he learns that without reading the roster.
 */
function clearedWords(command: PlayCommand): { name: string; text: string } {
  const steps = command.kind === "batch" ? command.commands : [command];
  const took = { men: 0, lines: 0, labels: 0, names: 0 };
  for (const step of steps) {
    if (step.kind === "remove-players") took.men += step.playerIds.length;
    else if (step.kind === "remove-paths") took.lines += step.pathIds.length;
    else if (step.kind === "remove-labels") took.labels += step.labelIds.length;
    else if (step.kind === "remove-assignments")
      took.names += step.assignmentIds.length;
  }
  const said = (count: number, one: string, many: string) =>
    count > 0 ? [`${count} ${count === 1 ? one : many}`] : [];
  const off = [
    ...said(took.men, "man", "men"),
    ...said(took.lines, "line", "lines"),
    ...said(took.labels, "label", "labels"),
    ...said(took.names, "name", "names"),
  ];
  return {
    name: command.kind === "batch" && command.label ? command.label : "Cleared",
    text: `— ${off.length > 0 ? off.join(", ") : "nothing"} off`,
  };
}

/** One of the defense's unit calls as a row of its Play call (ADR 0075). */
interface UnitCallRow {
  readonly group: PresetChoice["group"];
  readonly label: string;
  /** What the row says while nothing of its kind is on. */
  readonly empty: string;
  readonly title: string;
  /** The call of its kind on the field now, if one is. */
  readonly current?: string;
  /** Nobody is on the field for its calls to be given to. */
  readonly disabled?: boolean;
}

/**
 * The defense's unit calls, in the order a coordinator calls them: the
 * coverage, which is in charge, then the front, then the linebackers. A row
 * stands only when its unit has calls to offer.
 */
const DEFENSIVE_UNIT_ROWS: readonly UnitCallRow[] = Object.freeze([
  {
    group: "coverage",
    label: "Coverage",
    empty: "No coverage yet",
    title: "Coverages — give the secondary and the linebackers one call",
  },
  {
    group: "front",
    label: "Front",
    empty: "No front call yet",
    title: "Front calls — give the whole line one call",
  },
  {
    group: "linebackers",
    label: "Linebackers",
    empty: "No linebacker call yet",
    title: "Linebacker calls — say which backers are sent",
  },
]);

/** The play's own men as rows the Coach can pick from, grouped by position. */
function RosterList({
  onSelectPlayer,
  openZones = [],
  roster,
  selectedId,
}: {
  onSelectPlayer: (playerId: string) => void;
  /** Zones the coverage plays that nobody is in, named under the secondary. */
  openZones?: readonly string[];
  roster: Roster;
  selectedId?: string;
}) {
  return (
    <div className="roster">
      {roster.groups.map((group) => (
        <section className="roster-group" key={group.id}>
          <div className="section-heading roster-heading">{group.name}</div>
          {group.rows.map((row) => (
            <button
              aria-label={`${row.mark}: ${row.summary ?? row.nothingYet}${row.textOnly ? " · text only" : ""} — ${row.role}`}
              aria-pressed={row.player.id === selectedId}
              className="roster-row"
              data-roster-player={row.player.id}
              key={row.player.id}
              onClick={() => onSelectPlayer(row.player.id)}
              title={`${row.role || "Player"} — open his assignments`}
              type="button"
            >
              <span aria-hidden="true" className="roster-symbol">
                {row.mark}
              </span>
              <span
                className={`roster-summary${row.summary === undefined ? " empty" : ""}`}
              >
                {row.summary ?? row.nothingYet}
              </span>
              {row.textOnly ? (
                // Words with nothing drawn under them (issue #153): his to
                // keep, but not a route by name, so the row says so — beside
                // the words, where a long instruction cannot crowd it out.
                <span className="roster-text-only">· text only</span>
              ) : null}
              <span className="roster-role">{row.role}</span>
              <span aria-hidden="true" className="roster-chevron">
                ›
              </span>
            </button>
          ))}
          {group.id === "secondary"
            ? openZones.map((zone) => (
                <p
                  aria-label={`Open: ${zone}`}
                  className="roster-row roster-open"
                  key={zone}
                >
                  <span aria-hidden="true" className="roster-symbol">
                    !
                  </span>
                  <span className="roster-summary">{zone}</span>
                  <span className="roster-role">Open</span>
                </p>
              ))
            : null}
        </section>
      ))}
      {roster.total === 0 ? (
        <p className="roster-empty">
          Nobody on the field yet. Pick a formation from the tools or the
          sidebar to start.
        </p>
      ) : null}
    </div>
  );
}

/**
 * The right inspector is assignments only (ADR 0058): what each man on the
 * play's own unit is asked to do. Idle, it lists the play call — concept and
 * line call — and the roster; a picked man, line or note gets his own panel.
 * Formation, ball, shadow, library, layers and print live in the sidebar and
 * in Settings, not here. On a phone it is a sheet with two heights: peeked,
 * a single bar above the tools; full, the roster or the picked man.
 */
function Inspector({
  defensiveAdjustments,
  currentConcept,
  currentLineCall,
  labelEditor,
  linemanCount,
  onCollapse,
  onDeselect,
  onOpenPresets,
  onSelectPlayer,
  onSheetSnap,
  openZones,
  ref,
  roster,
  scopeBadge,
  selected,
  sheet = false,
  sheetSnap = "full",
  unit,
  unitCalls = [],
}: {
  defensiveAdjustments?: React.ReactNode;
  /** The concept drawn on the field now, if one is. */
  currentConcept?: string;
  currentLineCall?: string;
  /** The panel for what is picked out, when something is. */
  labelEditor?: React.ReactNode;
  linemanCount: number;
  onCollapse: () => void;
  onDeselect: () => void;
  onOpenPresets: (group: PresetChoice["group"]) => void;
  onSelectPlayer: (playerId: string) => void;
  onSheetSnap?: (snap: "peek" | "full") => void;
  openZones?: readonly string[];
  ref: Ref<HTMLElement>;
  roster: Roster;
  scopeBadge?: string;
  /** What is picked out, for the sheet's head and the pager. */
  selected?:
    | { readonly kind: "player"; readonly row?: RosterRow }
    | { readonly kind: "path"; readonly name: string }
    | { readonly kind: "label" };
  /** A sheet over a phone's field. */
  sheet?: boolean;
  sheetSnap?: "peek" | "full";
  unit: PlayDocument["unit"];
  /** The defense's unit calls, one row each, in the order they are called (ADR 0075). */
  unitCalls?: readonly UnitCallRow[];
}) {
  const defense = unit === "defense";
  // A man on words alone is counted — the words are his instruction (ADR
  // 0011) — and said apart, because nothing is drawn for him (issue #153).
  const count = `${roster.assigned} of ${roster.total}${
    roster.textOnly > 0 ? ` · ${roster.textOnly} text only` : ""
  }`;
  const selectedId =
    selected?.kind === "player" ? selected.row?.player.id : undefined;
  const playCall = defense ? (
    <section className="inspector-section play-call">
      <div className="section-heading">
        Play call
        {scopeBadge ? <span className="scope-tag">{scopeBadge}</span> : null}
      </div>
      {unitCalls.map((row) => (
        <button
          className="wide-picker preset-summary"
          data-unit-call={row.group}
          disabled={row.disabled}
          key={row.group}
          onClick={() => onOpenPresets(row.group)}
          title={row.title}
          type="button"
        >
          <span>{row.current ?? row.empty}</span>
          <span>{row.label} &nbsp;›</span>
        </button>
      ))}
    </section>
  ) : (
    <section className="inspector-section play-call">
      <div className="section-heading">
        Play call
        {scopeBadge ? <span className="scope-tag">{scopeBadge}</span> : null}
      </div>
      <button
        className="wide-picker preset-summary"
        onClick={() => onOpenPresets("concept")}
        title="Concepts — draw the whole distribution by role"
        type="button"
      >
        <span>{currentConcept ?? "No concept yet"}</span>
        <span>Concept &nbsp;›</span>
      </button>
      <button
        className="wide-picker preset-summary"
        onClick={() => onOpenPresets("line")}
        title={`Line calls — give all ${linemanCount} linemen the same call`}
        type="button"
      >
        <span>{currentLineCall ?? "No line call yet"}</span>
        <span>Line call &nbsp;›</span>
      </button>
    </section>
  );
  const rosterList = (
    <RosterList
      onSelectPlayer={onSelectPlayer}
      openZones={defense ? openZones : undefined}
      roster={roster}
      selectedId={selectedId}
    />
  );

  if (!sheet) {
    if (labelEditor) {
      return (
        <aside className="inspector" aria-label="Play inspector" ref={ref}>
          {defensiveAdjustments}
          {labelEditor}
        </aside>
      );
    }
    return (
      <aside className="inspector" aria-label="Play inspector" ref={ref}>
        <div className="inspector-bar assignments-bar">
          <strong>Assignments</strong>
          <span className="assignments-count">{count}</span>
          <span className="top-spacer" />
          <button
            aria-label="Hide the inspector"
            className="inspector-bar-button inspector-collapse"
            onClick={onCollapse}
            title="Hide the inspector — ⌥1"
            type="button"
          >
            ›
          </button>
        </div>
        {playCall}
        {defensiveAdjustments}
        {rosterList}
      </aside>
    );
  }

  // The sheet. Peeked: its head bar alone, so the field keeps the glass.
  // Full: the roster, or the picked thing with a pager through the unit.
  const snap = (next: "peek" | "full") => onSheetSnap?.(next);
  const calls = (
    defense
      ? unitCalls.map(({ current }) => current)
      : [currentConcept, currentLineCall]
  )
    .filter(Boolean)
    .join(" · ");
  if (sheetSnap === "peek") {
    return (
      <aside
        ref={ref}
        aria-label="Play inspector"
        className="inspector sheet sheet-peek"
        data-sheet="peek"
      >
        <button
          aria-label="Show all assignments"
          className="sheet-handle"
          onClick={() => snap("full")}
          title="Show all assignments"
          type="button"
        >
          <span aria-hidden="true" className="sheet-grab" />
          <strong>Assignments</strong>
          <span className="assignments-count">{count}</span>
          <span className="top-spacer" />
          {calls ? <span className="sheet-calls">{calls}</span> : null}
          <span aria-hidden="true" className="sheet-caret">
            ⌃
          </span>
        </button>
      </aside>
    );
  }
  // The full sheet's head is its grip, as the peek's bar is: a tap on it
  // anywhere past its own controls puts the sheet away. Field is the way
  // there for a keyboard or a reader.
  const onHeadClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("a, button, input, select, textarea")) return;
    snap("peek");
  };
  const fieldButton = (
    <button
      aria-label="Show the field"
      className="sheet-field"
      onClick={() => snap("peek")}
      title="Put the sheet away and show the field"
      type="button"
    >
      Field <span aria-hidden="true">⌄</span>
    </button>
  );
  if (labelEditor && selected) {
    const index =
      selectedId === undefined
        ? -1
        : roster.rows.findIndex(({ player }) => player.id === selectedId);
    const previous = index > 0 ? roster.rows[index - 1] : undefined;
    const next =
      index >= 0 && index < roster.rows.length - 1
        ? roster.rows[index + 1]
        : undefined;
    const title =
      selected.kind === "player" ? (
        <>
          <span aria-hidden="true" className="player-chip">
            {selected.row?.mark}
          </span>
          <span className="player-role">{selected.row?.role ?? "Player"}</span>
        </>
      ) : selected.kind === "path" ? (
        <span className="player-role">{selected.name}</span>
      ) : (
        <span className="player-role">Text</span>
      );
    return (
      <aside
        ref={ref}
        aria-label="Play inspector"
        className="inspector sheet sheet-full"
        data-sheet="full"
      >
        <div className="sheet-head" onClick={onHeadClick}>
          <span aria-hidden="true" className="sheet-grab" />
          <button
            aria-label={`All ${roster.total} — back to the roster`}
            className="sheet-back"
            onClick={onDeselect}
            type="button"
          >
            <span aria-hidden="true">‹</span> All {roster.total}
          </button>
          <span className="sheet-title">{title}</span>
          {fieldButton}
        </div>
        <div className="sheet-body">
          {defensiveAdjustments}
          {labelEditor}
        </div>
        {selected.kind === "player" && index >= 0 ? (
          <div aria-label="Next man" className="sheet-pager" role="group">
            <button
              className="sheet-prev"
              disabled={!previous}
              onClick={() => previous && onSelectPlayer(previous.player.id)}
              type="button"
            >
              <span aria-hidden="true">‹</span>{" "}
              {previous ? (
                <>
                  <strong>{previous.mark}</strong> {previous.summary ?? ""}
                </>
              ) : null}
            </button>
            <span className="sheet-pager-count">
              {index + 1} of {roster.total}
            </span>
            <button
              className="sheet-next"
              disabled={!next}
              onClick={() => next && onSelectPlayer(next.player.id)}
              type="button"
            >
              {next ? (
                <>
                  {next.summary ?? ""} <strong>{next.mark}</strong>
                </>
              ) : null}{" "}
              <span aria-hidden="true">›</span>
            </button>
          </div>
        ) : null}
      </aside>
    );
  }
  return (
    <aside
      ref={ref}
      aria-label="Play inspector"
      className="inspector sheet sheet-full"
      data-sheet="full"
    >
      <div className="sheet-head" onClick={onHeadClick}>
        <span aria-hidden="true" className="sheet-grab" />
        <strong>Assignments</strong>
        <span className="assignments-count">{count}</span>
        <span className="top-spacer" />
        {fieldButton}
      </div>
      <div className="sheet-body">
        {playCall}
        {defensiveAdjustments}
        {rosterList}
      </div>
    </aside>
  );
}

const unsignedIdentity = new UnavailableIdentity();
const localSyncSnapshot: SyncSnapshot = {
  status: "local",
  pendingCount: 0,
  conflictCount: 0,
};

/** What Present draws, for a shell that draws Present its own way (#280). */
/** Today's panels' props, which the new shell's panels take too (W-000015). */
export type PlayerInspectorProps = ComponentProps<typeof PlayerInspector>;
export type RouteInspectorProps = ComponentProps<typeof RouteInspector>;

export interface PresentView {
  readonly playName: string;
  readonly positionLine: string;
  readonly scene: SvgRenderScene;
  readonly svgRef: Ref<SVGSVGElement>;
  readonly plan: PlayAnimationPlan;
  readonly clock: PlaybackClock;
  readonly onPlay: () => void;
  readonly onRate: (rate: PlaybackRate) => void;
  readonly onReset: () => void;
  readonly onSeek: (timeMs: number) => void;
  readonly onStep: (direction: 1 | -1) => void;
  readonly onLeave: () => void;
}

/** One part of the new shell's chrome, drawn from what the editor hands it. */
function ChromeSlot<P>({
  draw,
  parts,
}: {
  draw: (parts: P) => ReactNode;
  parts: P;
}) {
  return draw(parts);
}

export function ChalkApp({
  runtime,
  identity = unsignedIdentity,
  lifecycle,
  settingsDialog,
  sync,
  tabBar,
  printExport,
  present,
  conflictInbox,
  nextChrome,
  nextPlaybooks: NextPlaybooks,
  initialView = "Editor",
  nextGamePlans: NextGamePlans,
}: {
  runtime: ChalkRuntime;
  identity?: IdentityPort;
  /** The installed shell's offline, update, and install states. */
  lifecycle?: AppLifecycle;
  sync?: SyncOrchestrator;
  /** The new shell's tab bar, drawn in place of today's header (#280). */
  tabBar?: ReactNode;
  /** The new shell's Print & export, drawn in place of today's (#280). */
  printExport?: (props: PrintExportProps) => ReactNode;
  /** The new shell's Present, drawn in place of today's (#280). */
  present?: ComponentType<PresentView>;
  /** The new shell's Conflict Inbox, opened in place of today's (#280). */
  conflictInbox?: (close: () => void) => ReactNode;
  /** The new shell's Settings, drawn in place of today's dialog (#280). */
  settingsDialog?: (settings: SettingsDialogProps) => ReactNode;
  /** The new shell's tab bar, sidebar and rail (#280, W-000014). */
  nextChrome?: NextChrome;
  /** The new shell's Playbooks page, drawn in place of today's (W-000019). */
  nextPlaybooks?: ComponentType<PlaybooksPageData>;
  /** Where this load opens. */
  initialView?: "Editor" | "Playbooks" | "Game Plans";
  /** The new shell's Game Plans page, drawn in place of today's (W-000020). */
  nextGamePlans?: ComponentType<GamePlansPageData>;
}) {
  const { editorStore } = runtime;
  const hasChrome = nextChrome !== undefined;
  const identitySession = useSyncExternalStore(
    (listener) => identity.subscribe(listener),
    () => identity.getSession(),
  );
  const syncSnapshot: SyncSnapshot = useSyncExternalStore(
    sync?.subscribe ??
      ((listener: () => void) => {
        void listener;
        return () => undefined;
      }),
    sync?.getSnapshot ?? (() => localSyncSnapshot),
  );
  const [activeView, setActiveView] = useState<View>(
    initialView === "Game Plans" ? "Playbooks" : initialView,
  );
  const [defenseAdjustmentScope, setDefenseAdjustmentScope] = useState<
    readonly string[] | null
  >(null);
  const [presentation, setPresentation] =
    useState<Presentation>(defaultPresentation);
  const [demoPlayName, setDemoPlayName] = useState(
    () => demoTour("tools").playName,
  );
  /** Which tour Help opened; the Demo tabs take over from there. */
  const [demoTourId, setDemoTourId] = useState<DemoTour["id"]>("tools");
  /** Which page of the Playbooks destination is showing (ADR 0060). */
  const [playbooksPage, setPlaybooksPage] =
    useState<PlaybooksPage>("playbooks");
  /** Inside the open book: its Plays or its Game plans. */
  const [bookTab, setBookTab] = useState<"plays" | "plans">(
    initialView === "Game Plans" ? "plans" : "plays",
  );
  /** The shelf shows the open book's pages until the Coach steps out to the books. */
  const [bookOpen, setBookOpen] = useState(true);
  /** The open book's name is a field on its bar while the Coach renames it. */
  const [renamingBook, setRenamingBook] = useState(false);
  /** The set the Plays page opens narrowed to, when a Coach came from the Formations page. */
  const [playsPreset, setPlaysPreset] = useState<{
    readonly formationId: string;
    readonly key: number;
  }>();
  /** The books on this device, for the shelf and the Playbook filter. */
  const [playbookSummaries, setPlaybookSummaries] = useState<
    readonly PlaybookSummary[]
  >([]);
  /** How the shelf lists its books, remembered on this device (issue #166). */
  const [shelfSort, setShelfSort] = useState<ShelfSort>("recent");
  useEffect(() => {
    let cancelled = false;
    void runtime.repository
      .getPreference(SHELF_SORT_KEY)
      .then((stored) => {
        if (cancelled) return;
        if (stored?.value === "name" || stored?.value === "recent") {
          setShelfSort(stored.value);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [runtime.repository]);
  /**
   * What the last thing done on the shelf or to a Play from the Playbooks
   * pages did — copied, moved, duplicated — said once under the bar.
   */
  const [libraryNotice, setLibraryNotice] = useState<string>();
  /** Every Play on the device, across its books, which is what the Plays page lists. */
  const [everyPlay, setEveryPlay] = useState<readonly PlaySearchProjection[]>(
    [],
  );
  const openBookPage = (tab: "plays" | "plans") => {
    setPlaybooksPage("playbooks");
    setBookOpen(true);
    setBookTab(tab);
  };
  const [activeTool, setActiveTool] = useState<Tool>("select");
  const [openMenu, setOpenMenu] = useState<Menu>(null);
  /**
   * The library the paper outputs read — wristband, scout cards, practice
   * cards, call sheet, playbook. Read from the repository when the Export
   * menu opens, so the action itself stays inside the click that raises the
   * print window; the open Play's current revision stands in for its stored
   * copy. Until the read lands, or where there is no library, the open Play
   * is the library.
   */
  const [library, setLibrary] = useState<{
    readonly plays: readonly PlayDocument[];
    readonly concepts: readonly Concept[];
  }>();
  /** Which library Plays the wristband prints, at most eight. */
  const [wristbandPicks, setWristbandPicks] = useState<readonly string[]>();
  const [overlay, setOverlay] = useState<Overlay>(null);
  // The original gives each panel its own toggle and calls hiding both "Focus
  // mode"; it does not carry a third piece of state for focus.
  const [railOpen, setRailOpen] = useState(true);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  /** The left sidebar (ADR 0058): docked on a desktop, a drawer on a phone. */
  const [sidebarOpen, setSidebarOpen] = useState(true);
  /** Which sidebar row's control is open — a popover, or a page in the drawer. */
  const [sidebarPopover, setSidebarPopover] = useState<string | null>(null);
  /** A phone's assignments sheet: peeked above the tools, or full height. */
  /**
   * The phone's sheet: its peek, or full. The new shell's sheet also rests
   * at "All 11", half the height (W-000018).
   */
  const [sheetSnap, setSheetSnap] = useState<"peek" | "all" | "full">("peek");
  const [settingsTab, setSettingsTab] = useState<SettingsTab>("field");
  const [themePreference, setThemePreference] = useThemePreference();
  const [fieldPreference, setFieldPreference] = useFieldPreference();
  /**
   * How the Coach left the chrome on this device — panels, unfolded
   * inspector sections, starred and recent presets (issue #64). Loaded once;
   * every change is written back as it happens.
   */
  const [chrome, setChrome] = useState<ChromeState>(defaultChromeState);
  const chromeRef = useRef<ChromeState>(defaultChromeState);
  const chromeLoadedRef = useRef(false);
  const [presetGroup, setPresetGroup] = useState<PresetChoice["group"]>();
  const [zonesHidden, setZonesHidden] = useState(false);
  const [recoveryDismissed, setRecoveryDismissed] = useState(false);
  const [freedStorage, setFreedStorage] = useState<ChalkRuntime["storage"]>();
  const [snapEnabled, setSnapEnabled] = useState(true);
  // Free draw traces a line under the held pointer; off, each click is a
  // break. Remembered per device with the rest of the chrome.
  const [freeDraw, setFreeDraw] = useState(false);
  const drawingMode: FieldDrawingMode = freeDraw ? "free" : "breaks";
  const [interaction, setInteraction] = useState(idleFieldInteraction);
  const selection = useMemo(
    () => pickedItems(interaction.pick),
    [interaction.pick],
  );
  const pickedPart = routePart(interaction.pick);
  const [hoveredPlayerId, setHoveredPlayerId] = useState<string>();
  // The line whose row in a man's panel the mouse is over, lit on the field.
  const [hoveredLineId, setHoveredLineId] = useState<string>();
  const hoverLine = useCallback((pathId: string, hovering: boolean) => {
    setHoveredLineId((current) =>
      hovering ? pathId : current === pathId ? undefined : current,
    );
  }, []);
  // Pointer events can outpace React's render loop; the ref is the machine's
  // authoritative model so no event ever reduces against a stale one.
  const interactionRef = useRef<FieldInteractionModel>(interaction);
  /**
   * The defender whose man is being picked on the field (ADR 0060), the way
   * Arc Play Flag targets one: the next press on a receiver gives him that
   * man, and a press anywhere else, or Escape, puts the pick down. The ref
   * is what the field and the keys read, since they read everything live.
   */
  const [coverPick, setCoverPickState] = useState<string>();
  const coverPickRef = useRef<string | undefined>(undefined);
  const setCoverPick = (defenderId: string | undefined): void => {
    coverPickRef.current = defenderId;
    setCoverPickState(defenderId);
  };
  /**
   * The defender being picked for, read live — and only while he is still
   * the one selected: choosing anyone else, or nobody, puts the pick down.
   */
  const coverPickingFor = (): string | undefined => {
    const defenderId = coverPickRef.current;
    if (defenderId === undefined) return undefined;
    const selection = pickedItems(interactionRef.current.pick);
    if (
      selection.length === 1 &&
      selection[0]?.kind === "player" &&
      selection[0].id === defenderId
    ) {
      return defenderId;
    }
    setCoverPick(undefined);
    return undefined;
  };
  const fieldSvgRef = useRef<SVGSVGElement | null>(null);
  const inspectorRef = useRef<HTMLElement | null>(null);
  const quickTrayRef = useRef<HTMLElement | null>(null);
  const livePreviewRef = useRef<LiveFieldPaint | undefined>(undefined);
  const heldLiveRef = useRef<LiveFieldPaint | undefined>(undefined);
  /**
   * A completed drag writes the Play asynchronously. Until that document
   * lands, the last live translation stays on the SVG so the man does not
   * snap back to where he started. Escape, and any idle with no command,
   * must not hold — there is no save coming to clear it.
   */
  const pendingCommitPaintRef = useRef(false);
  const publishLiveVisualsRef = useRef<
    (model: FieldInteractionModel, metrics?: PaintLoopSample) => void
  >(() => undefined);
  /**
   * Moves waiting for the next paint. A drag only needs the latest point.
   * A traced stroke needs every sample: the fit runs through the hand's
   * path, and keeping only the last point in the frame straightens the bend.
   */
  const pendingPointersRef = useRef<FieldInteractionEvent[]>([]);
  const [paintLoop] = useState(() =>
    createPaintLoop({
      now: () => performance.now(),
      requestAnimationFrame: (callback) => requestAnimationFrame(callback),
      cancelAnimationFrame: (handle) => cancelAnimationFrame(handle),
    }),
  );
  const [liveStore] = useState(() =>
    createLiveSnapshotStore<FieldInteractionModel>(idleFieldInteraction),
  );
  /** What Print & export opens on, and the outputs run lately (issue #69). */
  const [outputSpec, setOutputSpec] = useState<OutputSpec>(() =>
    defaultOutputSpec(defaultPresentation),
  );
  const [outputPresets, setOutputPresets] = useState<readonly OutputPreset[]>(
    [],
  );
  /**
   * What the Coach is typing into a note, held here until he leaves the
   * field. The committed text arrives asynchronously (ADR 0012), so binding
   * the input straight to it would drop keystrokes that land mid-save — the
   * same reason the Play name has a draft in the EditorStore.
   */
  const [labelTextDraft, setLabelTextDraft] = useState<{
    readonly id: string;
    readonly text: string;
  }>();
  /**
   * The Coaching field the Coach is typing into, held for the same reason the
   * note's text is: the committed value arrives asynchronously, and only one
   * of these fields has the caret at a time.
   */
  const [coachingDraft, setCoachingDraft] = useState<{
    readonly pathId: string;
    readonly field: RouteCoachingField;
    readonly value: string;
  }>();
  const [timingDraft, setTimingDraft] = useState<{
    readonly pathId: string;
    readonly field: RouteTimingField;
    readonly value: string;
  }>();
  /** The letter or tag the Coach is typing onto a man, held for the same reason. */
  const [playerDraft, setPlayerDraft] = useState<{
    readonly playerId: string;
    readonly field: "label" | "sublabel";
    readonly value: string;
  }>();
  /** Where the Coach asked what he can do to the thing under his pointer. */
  const [contextMenu, setContextMenu] = useState<{
    readonly x: number;
    readonly y: number;
  }>();
  /**
   * Where the Coach is looking. It is not part of the Play — panning is not
   * an edit and none of it is undoable — so it lives beside the interaction
   * model rather than in the document.
   */
  const [camera, setCameraState] = useState<Camera>(() =>
    fitCamera(EDITOR_FRAME),
  );
  const cameraRef = useRef(camera);
  const setCamera = (next: Camera | ((current: Camera) => Camera)) => {
    setCameraState((current) => {
      // React 18 Strict Mode invokes this updater twice in development with
      // the same previous state. Zoom and pan must be functions of that
      // state — reading a mutated cameraRef would apply the step twice and
      // lie about the status-bar percentage.
      const resolved = typeof next === "function" ? next(current) : next;
      cameraRef.current = resolved;
      const live = livePreviewRef.current;
      if (live) {
        // A committed camera is React's viewBox. Drop any live camera stamp
        // so FieldDiagram cannot write the previous frame back over a wheel
        // or keyboard zoom after it reapplies live paint.
        livePreviewRef.current = {
          ...(live.move === undefined ? {} : { move: live.move }),
          ...(live.pathStrokes === undefined
            ? {}
            : { pathStrokes: live.pathStrokes }),
          ...(live.metrics === undefined ? {} : { metrics: live.metrics }),
        };
      }
      return resolved;
    });
  };
  /** How wide the field is really drawn, watched so a resize is felt. */
  const [fieldWidthPx, setFieldWidthPx] = useState(EDITOR_FRAME.width);
  /** The set or call under the Coach's pointer in a browser, drawn on the field. */
  const [previewFormationId, setPreviewFormationId] = useState<string>();
  /**
   * Whether a call arrives with its drops and blitzes drawn. Off to begin
   * with, as the original has it: a call dropped in as an alignment is
   * something to draw your own coverage on top of, and a Coach who wants the
   * assignments asks for them. It is remembered between visits, because
   * whichever he wants he tends to want every time.
   */
  const [callAssignments, setCallAssignments] = useState(false);
  /**
   * What just happened, said where he is already looking, with one undo
   * within reach. The original holds it for a little over four seconds.
   */
  const [toast, setToast] = useState<{
    readonly name: string;
    readonly text: string;
  }>();
  // A press held still on a touch or a Pencil opens the same menu the mouse
  // opens with its right button, so the timer is armed on the press and
  // disarmed by anything that turns it into a gesture.
  const longPressRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Fingers on the field, so two of them can be read as a pinch. */
  const touchesRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{
    distance: number;
    midX: number;
    midY: number;
  }>(undefined);
  /** Where a pan gesture last was, in client pixels. */
  const panRef = useRef<{ x: number; y: number }>(undefined);
  /**
   * Which pointer the Coach has in his hand. An iPad calls itself coarse
   * whichever one it is, so the field watches what actually touches it
   * (ADR 0016).
   */
  const stylusRef = useRef<StylusState>(idleStylus);
  const [precisePointer, setPrecisePointer] = useState(() => !deviceIsCoarse());
  /**
   * A screen below the editor's floor opens straight into the editor laid
   * out for a phone (issue #92) — a two-row header, the tools in a tray
   * along the bottom, the inspector as a sheet over the field. There is no
   * read-only stop on the way in: a Coach who comes back to Chalk after
   * switching apps picks up where he left off.
   */
  const [phoneWorkspace, setPhoneWorkspace] = useState(false);
  /**
   * Below the docked inspector's floor the inspector is a drawer over the
   * field (issue #68). Watched, because a tablet turns over.
   */
  const compactRef = useRef(false);
  const [compact, setCompact] = useState(false);
  /**
   * The inspector stands over the field rather than beside it: a drawer on
   * a tablet, a sheet on a phone. Either goes away when the Coach is done
   * with it — a tap past it, or the pick he opened it for.
   */
  const inspectorFloats = compact || phoneWorkspace;
  /** The sidebar is a drawer over the field's left edge on the same screens. */
  const sidebarFloats = compact || phoneWorkspace;
  /**
   * The new shell draws its own sidebar, rail and panels everywhere but a
   * phone (#280). Under 1024 px, on an upright iPad, the panel slides over
   * the field and the sidebar is a drawer (W-000017).
   */
  const nextFrame = nextChrome !== undefined && !phoneWorkspace;
  const nextTablet = nextFrame && compact;
  /**
   * Under 668 px the new shell draws a phone's bar, its drawer and its one
   * sheet, and puts playback on the field (W-000018).
   */
  const nextPhone = nextChrome !== undefined && phoneWorkspace;
  /** The new shell's marks over the field: the line chip and the drawing capsule. */
  const nextField = nextFrame || nextPhone;
  /** Whether space is down, which turns any drag into a pan. */
  const spaceHeldRef = useRef(false);
  /** A space-drag consumed the key, so keyup must not also play. */
  const spacePannedRef = useRef(false);
  const timelineRef = useRef<HTMLDivElement>(null);
  // Entities the Coach has just made whose commit has not landed. Selection
  // must not be pruned of something that is still on its way.
  const pendingInsertsRef = useRef<Set<string>>(new Set());
  // The runtime reports storage health; freeing space supersedes that reading.
  const storage = freedStorage ?? runtime.storage;
  const editor = useSyncExternalStore(
    editorStore.subscribe,
    editorStore.getSnapshot,
    editorStore.getSnapshot,
  );
  const playbook = usePlaybookLibrary(runtime, editorStore);
  /**
   * The defensive calls as this Playbook stands them: corners and deep
   * safeties at the depths the Coach set in Settings (ADR 0061).
   */
  const coverageDepths = playbook.snapshot.playbook.coverageDepths;
  // The book is read again each time the Coach comes to it, so a Play he
  // just drew or started from a set is on the page with its set and type.
  const refreshLibrary = playbook.refresh;
  useEffect(() => {
    if (activeView !== "Playbooks") return;
    void refreshLibrary();
  }, [activeView, refreshLibrary]);
  // What the shelf last did is said once, then goes, as a toast does.
  useEffect(() => {
    if (!libraryNotice) return;
    const timer = setTimeout(() => setLibraryNotice(undefined), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [libraryNotice]);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      runtime.library.listPlaybooks(),
      runtime.library.listEveryPlaySummary(),
    ]).then(([books, plays]) => {
      if (cancelled) return;
      setPlaybookSummaries(books);
      setEveryPlay(plays);
    });
    return () => {
      cancelled = true;
    };
  }, [runtime.library, playbook.snapshot]);
  const animationPlan = useMemo(
    () => planPlay(editor.document),
    [editor.document],
  );
  const [playback, setPlayback] = useState<PlaybackClock>(() =>
    idlePlayback(animationPlan.startMs),
  );
  const playbackRef = useRef(playback);
  const [sceneAnchorMs, setSceneAnchorMs] = useState<number | null>(null);
  // Drawing a motion moves where the timeline starts, back before the snap.
  // A clock at rest stays at rest — at the new start, with everybody at his
  // stance — rather than being left at the snap, which would show the man at
  // the end of his motion and grey the rest of the Play (issue #164).
  const restStartRef = useRef(animationPlan.startMs);
  useLayoutEffect(() => {
    const was = restStartRef.current;
    restStartRef.current = animationPlan.startMs;
    const clock = playbackRef.current;
    if (was === animationPlan.startMs || clock.playing || clock.timeMs !== was)
      return;
    const next = resetPlayback(clock, animationPlan.startMs);
    playbackRef.current = next;
    setPlayback(next);
  }, [animationPlan.startMs]);
  const reducedMotion =
    typeof globalThis.matchMedia === "function" &&
    globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /**
   * The sets the Coach saved himself and what he starred in either book. Held
   * here and written through to the device, so the browser answers at once
   * and the answer survives closing Chalk. A favorite is about this Coach on
   * this device rather than about the Play, so none of it enters a document.
   */
  const [coachFormations, setCoachFormations] = useState<readonly Formation[]>(
    runtime.coachSets.formations,
  );
  const [favoriteFormationIds, setFavoriteFormationIds] = useState<
    readonly string[]
  >(runtime.coachSets.favoriteFormationIds);
  const [favoriteCallIds, setFavoriteCallIds] = useState<readonly string[]>(
    runtime.coachSets.favoriteCallIds,
  );
  /** The offensive sets the Coach saved; his fronts are calls, below. */
  const coachSets = useMemo(
    () => coachFormations.filter(({ unit }) => unit !== "defense"),
    [coachFormations],
  );
  /** Both books at once: what Chalk ships, then what the Coach kept. */
  const allFormations = useMemo(
    (): readonly Formation[] => [...stockFormations, ...coachSets],
    [coachSets],
  );
  /**
   * The defensive calls as this Playbook stands them: corners and deep
   * safeties at the depths the Coach set in Settings (ADR 0061), then the
   * fronts he saved from the field himself, under Mine (issue #166).
   */
  const defensiveCalls = useMemo(
    () => [
      ...defensiveCallsAt(stockDefensiveCalls, coverageDepths),
      ...coachFormations
        .filter(({ unit }) => unit === "defense")
        .map(coachDefensiveCall),
    ],
    [coachFormations, coverageDepths],
  );
  /** What a hover can preview: every set, and every call at the Coach's depths. */
  const previewFormations = useMemo(
    (): readonly Formation[] => [
      ...allFormations,
      ...defensiveCalls.map(({ formation }) => formation),
    ],
    [allFormations, defensiveCalls],
  );

  const toggled = (ids: readonly string[], id: string): readonly string[] =>
    ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];

  const toggleFavoriteFormation = (formationId: string): void => {
    const next = toggled(favoriteFormationIds, formationId);
    setFavoriteFormationIds(next);
    void runtime.setFavoriteFormations(next);
  };

  const toggleFavoriteCall = (callId: string): void => {
    const next = toggled(favoriteCallIds, callId);
    setFavoriteCallIds(next);
    void runtime.setFavoriteCalls(next);
  };

  /**
   * The offense on the field, kept as a set of its own. The Coach named it to
   * reach for it, so — as the original does — it is starred the moment it is
   * saved rather than waiting to be starred later.
   */
  const saveCoachFormation = (name: string): void => {
    const formation = formationFromOffense(editor.document, {
      id: createStableId("formation"),
      playbookId: editor.document.playbookId,
      name,
      slotId: () => createStableId("slot"),
    });
    if (!formation) return;
    keepCoachFormation(formation);
    const next = [
      ...favoriteFormationIds.filter((id) => id !== formation.id),
      formation.id,
    ];
    setFavoriteFormationIds(next);
    void runtime.setFavoriteFormations(next);
    setToast({ name: formation.name, text: "— saved as a formation" });
  };

  /**
   * A set or front the Coach named. A second one of the same side under a
   * name he already used replaces the first, so the name a Coach reaches
   * for means one thing.
   */
  const keepCoachFormation = (formation: Formation): void => {
    const replaced = coachFormations.filter(
      (kept) => kept.unit === formation.unit && kept.name === formation.name,
    );
    setCoachFormations((current) => [
      ...current.filter(
        (kept) => kept.unit !== formation.unit || kept.name !== formation.name,
      ),
      formation,
    ]);
    for (const { id } of replaced) void runtime.removeCoachFormation(id);
    void runtime.saveCoachFormation(formation);
  };

  /**
   * The defense on the field, kept as a front of the Coach's own under Mine
   * in the Defenses book (issue #166) — a Goal Line 6-2 he built by hand is
   * one pick away on the next Play. Starred as it is saved, like a set.
   */
  const saveCoachDefense = (name: string): void => {
    const formation = formationFromDefense(editor.document, {
      id: createStableId("formation"),
      playbookId: editor.document.playbookId,
      name,
      slotId: () => createStableId("slot"),
    });
    if (!formation) return;
    keepCoachFormation(formation);
    const next = [
      ...favoriteCallIds.filter((id) => id !== formation.id),
      formation.id,
    ];
    setFavoriteCallIds(next);
    void runtime.setFavoriteCalls(next);
    setToast({ name: formation.name, text: "— saved as a defense" });
  };

  const removeCoachFormation = (formationId: string): void => {
    setCoachFormations((current) =>
      current.filter(({ id }) => id !== formationId),
    );
    void runtime.removeCoachFormation(formationId);
  };

  // The committed Play is what React draws. Mid-drag the live paint loop
  // patches only the SVG that moved, so a pointermove never clones the
  // document or rebuilds the field (ADR 0002).
  useLayoutEffect(() => {
    pendingCommitPaintRef.current = false;
    heldLiveRef.current = undefined;
    const live = livePreviewRef.current;
    livePreviewRef.current = live
      ? {
          ...(live.metrics === undefined ? {} : { metrics: live.metrics }),
          ...(panRef.current !== undefined || pinchRef.current !== undefined
            ? { camera: cameraRef.current }
            : {}),
        }
      : undefined;
    if (fieldSvgRef.current) {
      applyLiveFieldPaint(fieldSvgRef.current, livePreviewRef.current);
    }
  }, [editor.document]);
  const playbackTimeMs = clampPlaybackTime(playback.timeMs, {
    startMs: animationPlan.startMs,
    endMs: animationPlan.endMs,
  });
  const visibleClock: PlaybackClock =
    playbackTimeMs === playback.timeMs
      ? playback
      : { ...playback, timeMs: playbackTimeMs };
  const showAnimation = playbackShowsAnimation(
    visibleClock.timeMs,
    animationPlan.startMs,
    playback.playing,
  );
  const sceneTimeMs = playback.playing
    ? (sceneAnchorMs ?? visibleClock.timeMs)
    : visibleClock.timeMs;
  const scene = useMemo(() => {
    const forView: Presentation =
      activeView === "Present"
        ? { ...presentation, present: true }
        : presentation;
    return buildSvgRenderScene(
      buildRenderScene(editor.document, {
        presentation: forView,
        ...(showAnimation
          ? { atMs: sceneTimeMs, playing: playback.playing }
          : {}),
      }),
    );
  }, [
    activeView,
    editor.document,
    playback.playing,
    presentation,
    sceneTimeMs,
    showAnimation,
  ]);
  const selectionKeys = useMemo(
    () => new Set(selection.map(({ kind, id }) => selectionKey(kind, id))),
    [selection],
  );
  /** The one selected label, whose Text panel replaces the idle inspector. */
  const selectedLabel =
    selection.length === 1 && selection[0]?.kind === "label"
      ? editor.document.labels.find(({ id }) => id === selection[0]!.id)
      : undefined;
  /**
   * What the Coaching fields show: the committed value, unless the Coach has
   * the caret in one of them, in which case what he has typed.
   */
  const routeCoaching = (
    path: MovementPath,
  ): Readonly<Record<RouteCoachingField, string>> => {
    const committed = {
      readOrder: path.readOrder === undefined ? "" : String(path.readOrder),
      assignment: assignmentForPath(editor.document, path.id)?.text ?? "",
      conversion: path.conversion ?? "",
      coachingNote: path.coachingNote ?? "",
    };
    return coachingDraft?.pathId === path.id
      ? { ...committed, [coachingDraft.field]: coachingDraft.value }
      : committed;
  };
  /**
   * Typing here coalesces into one undo entry until the Coach leaves the
   * field, the way retyping a note does (ADR 0012).
   */
  const editRouteCoaching = (
    pathId: string,
    field: RouteCoachingField,
    value: string,
  ): void => {
    setCoachingDraft({ pathId, field, value });
    // Built against the Play as it will be when the edit runs, not as it is
    // now: saves are serialised, and a command carries whole entities, so one
    // built a save out of date puts back the field the save before it had
    // just changed. Typing four coaching fields quickly is exactly that case.
    void editorStore
      .applyEdit(
        (current) =>
          field === "readOrder"
            ? setRouteReadCommand(
                current,
                pathId,
                value === "" ? undefined : Number(value),
              )
            : field === "assignment"
              ? setRouteAssignmentCommand(current, pathId, value, () =>
                  createStableId("assignment"),
                )
              : setRouteCoachingTextCommand(current, pathId, field, value),
        { coalesce: true },
      )
      .catch(() => undefined);
  };
  const routeTiming = (
    path: MovementPath,
  ): Readonly<Record<RouteTimingField, string>> => {
    const player = editor.document.players.find(
      ({ id }) => id === path.playerId,
    );
    const resolved = resolvePathTiming(path, player);
    const committed = {
      delay: resolved.delayBeats.toFixed(1),
      speed: `${resolved.speedMultiplier.toFixed(1)}×`,
      hold: resolved.holdSeconds.toFixed(1),
    };
    return timingDraft?.pathId === path.id
      ? { ...committed, [timingDraft.field]: timingDraft.value }
      : committed;
  };
  const editRouteTiming = (
    pathId: string,
    field: RouteTimingField,
    value: string,
  ): void => {
    setTimingDraft({ pathId, field, value });
    const parsed = Number.parseFloat(value.replace("×", ""));
    if (Number.isNaN(parsed)) return;
    void editorStore
      .applyEdit(
        (current) => setRouteTimingCommand(current, pathId, field, parsed),
        { coalesce: true },
      )
      .catch(() => undefined);
  };
  const bounds = {
    startMs: animationPlan.startMs,
    endMs: animationPlan.endMs,
  };
  const paintPlaybackFrame = (clock: PlaybackClock): void => {
    const svg = fieldSvgRef.current;
    const timeline = timelineRef.current;
    const frame = evaluatePlayAt(
      editorStore.getSnapshot().document,
      clock.timeMs,
      animationPlan,
    );
    const projection = createSvgProjection(
      editorStore.getSnapshot().document.fieldProfile,
    );
    if (svg) {
      applyLiveFieldPaint(svg, {
        playback: {
          players: editorStore.getSnapshot().document.players.map((player) => {
            const position =
              frame.playerPositions[player.id] ?? player.position;
            const point = projectCoordinate(position, projection);
            return { id: player.id, x: point.x, y: point.y };
          }),
          trails: frame.trails.map((trail) => ({
            pathId: `${trail.pathId}-trail`,
            d: trail.points
              .map((point, index) => {
                const projected = projectCoordinate(point, projection);
                return `${index === 0 ? "M" : "L"} ${projected.x.toFixed(1)} ${projected.y.toFixed(1)}`;
              })
              .join(" "),
          })),
        },
      });
      svg.setAttribute("data-playback-time", String(clock.timeMs));
    }
    if (timeline) {
      const span = Math.max(1, bounds.endMs - bounds.startMs);
      const progress = Math.min(
        1,
        Math.max(0, (clock.timeMs - bounds.startMs) / span),
      );
      timeline.setAttribute("data-playback-time", String(clock.timeMs));
      timeline.setAttribute(
        "data-playback-playing",
        clock.playing ? "true" : "false",
      );
      const clockNode = timeline.querySelector("code");
      if (clockNode) {
        clockNode.textContent =
          clockNode.getAttribute("data-clock") === "elapsed"
            ? formatPlaybackClock(clock.timeMs)
            : `${formatPlaybackClock(clock.timeMs)} / ${(bounds.endMs / 1000).toFixed(1)}s`;
      }
      const fill = timeline.querySelector<HTMLElement>(".scrubber-fill");
      if (fill) fill.style.width = `${progress * 100}%`;
      const thumb = timeline.querySelector<HTMLElement>(".scrubber i");
      if (thumb) thumb.style.left = `calc(${progress * 100}% - 6px)`;
    }
  };
  const runPlayback = (next: PlaybackClock): void => {
    if (next.playing && !playbackRef.current.playing) {
      setSceneAnchorMs(next.timeMs);
    } else if (!next.playing) {
      setSceneAnchorMs(null);
    }
    playbackRef.current = next;
    setPlayback(next);
  };
  const togglePlay = (): void => {
    runPlayback(
      togglePlayback(playbackRef.current, readPlaybackNow(), bounds, {
        reducedMotion,
      }),
    );
  };
  const togglePlayRef = useRef(togglePlay);
  const changeRate = (rate: PlaybackRate): void => {
    runPlayback(setPlaybackRate(playbackRef.current, rate, readPlaybackNow()));
  };
  const seekPlay = (timeMs: number): void => {
    runPlayback(seekPlayback(playbackRef.current, timeMs, bounds));
  };
  const resetPlay = (): void => {
    runPlayback(resetPlayback(playbackRef.current, bounds.startMs));
  };
  /**
   * Handles belong to exactly one selected route, as in the original: a
   * multi-selection is being moved as a group, not edited node by node.
   */
  const selectedPath =
    activeTool !== "text" &&
    !interaction.drawing &&
    selection.length === 1 &&
    selection[0]?.kind === "path"
      ? editor.document.paths.find(({ id }) => id === selection[0]!.id)
      : undefined;
  /**
   * The one selected man, whose Player panel replaces the idle inspector. The
   * Hand moves the view, not the pick, so his panel stays open under it.
   */
  const selectedPlayer =
    activeTool !== "text" &&
    !interaction.drawing &&
    selection.length === 1 &&
    selection[0]?.kind === "player"
      ? editor.document.players.find(({ id }) => id === selection[0]!.id)
      : undefined;
  /** Every line he has, named the way the original names them. */
  const playerLines = (player: Player) => {
    const his = editor.document.paths.filter(
      ({ playerId }) => playerId === player.id,
    );
    return his.map((path, index) => ({
      id: path.id,
      kind: path.kind,
      // A route is his base stem or an alternate to it, counted among his
      // routes: a motion or a block before it is not a route he could run
      // instead (issue #164).
      name: lineName(
        path,
        his.slice(0, index).filter(({ kind }) => kind === path.kind).length,
        assignmentForPath(editor.document, path.id)?.text,
      ),
      // Each kind of line is offered the calls that belong to it: a route
      // gets the tree — the quarterback's, his own calls — a block gets the
      // blocking calls, and a defender's
      // line gets the drops, the man calls and the rushes. A motion and a
      // ball flight have no catalogue of their own, so they are offered
      // none rather than somebody else's.
      presets:
        path.kind === "route"
          ? routeCallsFor(editor.document, player)
          : path.kind === "block"
            ? blockPresets.map(({ key, name }) => ({ key, name }))
            : defensiveLineKinds.has(path.kind)
              ? assignmentCallsFor(editor.document, player)
              : [],
      ...(path.preset === undefined ? {} : { preset: path.preset }),
    }));
  };
  /**
   * The new shell's line panel redraws a block or a defender's line as one
   * of the calls it can be, as today's line rows do from their Quick call
   * list. A route has its own quick calls, and a motion has none.
   */
  const redrawCalls = (path: MovementPath, owner: Player) => {
    const calls =
      playerLines(owner).find(({ id }) => id === path.id)?.presets ?? [];
    if (calls.length === 0) return undefined;
    return {
      heading: path.kind === "block" ? "Quick blocks" : "Quick assignments",
      calls,
      columns: 3 as const,
    };
  };
  /** Whom a defender in man covers, and whom he could (ADR 0060). */
  const playerCoverage = (player: Player): PlayerCoverage | undefined => {
    if (player.unit !== "defense") return undefined;
    const coverage = manCoverageFor(editor.document, player.id);
    if (!coverage) return undefined;
    const scheme = manCoverageScheme(editor.document);
    return {
      ...(coverage.receiver ? { receiverId: coverage.receiver.player.id } : {}),
      chosen: coverage.chosen,
      ...(scheme ? { scheme } : {}),
      receivers: coverableReceivers(editor.document).map((receiver) => ({
        id: receiver.player.id,
        name: receiverName(receiver),
      })),
    };
  };
  /** Every call off a catalogue he is already running, by its key. */
  const playerPresets = (player: Player): ReadonlySet<string> =>
    new Set(
      editor.document.paths.flatMap(({ playerId, preset }) =>
        playerId === player.id && preset !== undefined ? [preset] : [],
      ),
    );
  const playerText = (
    player: Player,
  ): Readonly<Record<"label" | "sublabel", string>> => {
    const committed = { label: player.label, sublabel: player.sublabel };
    return playerDraft?.playerId === player.id
      ? { ...committed, [playerDraft.field]: playerDraft.value }
      : committed;
  };
  /** Moves what the Coach is working on without changing the Play itself. */
  const focusInteraction = (next: Partial<FieldInteractionModel>): void => {
    const model = { ...interactionRef.current, ...next };
    interactionRef.current = model;
    setInteraction(model);
    publishLiveVisualsRef.current(model);
  };
  /**
   * Entities a command is about to make, held as pending until the commit
   * lands. Kept in one stable callback so reaching the ref stays out of
   * render, however the command arrived.
   */
  const markInsertsPending = useCallback((command: PlayCommand): void => {
    for (const id of insertedEntityIds(command)) {
      pendingInsertsRef.current.add(id);
    }
  }, []);
  /**
   * Entities the preview made that the build in the queue did not, because
   * an edit ahead of it changed the Play. They will never arrive, so they
   * stop holding the selection open.
   */
  const dropUnmadeInserts = (
    shown: PlayCommand,
    landed: PlayCommand | undefined,
  ): void => {
    const made = new Set(landed ? insertedEntityIds(landed) : []);
    const unmade = [...insertedEntityIds(shown)].filter((id) => !made.has(id));
    if (unmade.length === 0) return;
    for (const id of unmade) pendingInsertsRef.current.delete(id);
    const pruned = pruneFieldSelection(
      interactionRef.current,
      editorStore.getSnapshot().document,
      pendingInsertsRef.current,
    );
    if (pruned !== interactionRef.current) {
      interactionRef.current = pruned;
      setInteraction(pruned);
    }
  };

  /**
   * An edit built from the Play: what a gesture, a panel button or a menu
   * item does. It goes to the save queue as a builder and runs against the
   * Play as it stands when its turn comes, so it never puts back what an
   * edit still saving changed (FindingGestureDuringSave). It is built once
   * now as well, against the Play on screen, and that build comes back for
   * what the shell shows at once: a toast, a selection, the entities held
   * as pending. Both builds get the same new ids from `repeatableIds`.
   */
  const queueBuiltEdit = <Built,>(
    build: (document: PlayDocument, createId: CreateId) => Built,
    commandOf: (built: Built) => PlayCommand | undefined,
    {
      broadcast = false,
      ...options
    }: ApplyCommandOptions & { readonly broadcast?: boolean } = {},
  ): Built => {
    const ids = repeatableIds();
    const built = build(editorStore.getSnapshot().document, ids.create);
    const command = commandOf(built);
    if (!command) return built;
    markInsertsPending(command);
    // The sibling Plays get what landed, not the preview built from a Play
    // an edit still saving has not reached.
    let landed: PlayCommand | undefined;
    void editorStore
      .applyEdit((document) => {
        landed = commandOf(build(document, ids.again()));
        return landed;
      }, options)
      .then(() => {
        dropUnmadeInserts(command, landed);
        if (broadcast && landed) playbook.maybeBroadcast(landed);
      })
      .catch(() => undefined);
    return built;
  };
  const queueEdit = (
    build: BuildEdit,
    options?: ApplyCommandOptions & { readonly broadcast?: boolean },
  ): PlayCommand | undefined =>
    queueBuiltEdit(build, (command) => command, options);
  /**
   * A panel action that also moves what the Coach is working on: giving a
   * man another line selects it, forking a stem narrows to the fork. The
   * insert is held as pending for the same reason a drawn route is: the
   * selection must survive the instant before the save lands.
   */
  const runPanelEdit = (
    build: BuildEdit,
    next:
      | Partial<FieldInteractionModel>
      | ((command: PlayCommand) => Partial<FieldInteractionModel>),
  ): PlayCommand | undefined => {
    const command = queueEdit(build, { broadcast: true });
    if (command)
      focusInteraction(typeof next === "function" ? next(command) : next);
    return command;
  };
  /**
   * An option picked in the inspector is the answer (product request
   * 2026-09-29): a call, a shape, a colour or a man to cover. The drawer or
   * sheet covering the field gets out of the way the moment he picks, so the
   * field shows what he chose — a phone's sheet drops to its peek and a
   * tablet's drawer closes. The desktop's inspector stands beside the field
   * rather than over it, and stays.
   */
  const putInspectorAway = (): void => {
    if (phoneWorkspace) setSheetSnap("peek");
    else if (inspectorFloats) setInspectorOpen(false);
  };
  /**
   * A quick route renames a line it reshapes, but never over the Coach's own
   * words for it (issue #160). When it keeps them it says so, where he is
   * looking, so the name left on the new shape is one he chose to keep.
   */
  const sayKeptName = (
    command: PlayCommand | undefined,
    document: PlayDocument,
    pathId: string | undefined,
  ): void => {
    if (!command || pathId === undefined) return;
    const kept = keptRouteName(document, pathId);
    if (kept) setToast({ name: kept, text: "— kept as the route's name" });
  };
  /**
   * A call off a catalogue put on the man the Coach has picked out. A route
   * reshapes his base stem, or is drawn from his stance where he has none —
   * without that second case a man with nothing on him has to be given an
   * alternate first and then redrawn, which is not what was asked for. A
   * block or a drop is a whole call rather than a shape, so it replaces what
   * he was doing of that kind, and asking for the one he has takes it off.
   *
   * The selection is left on the man in both cases, for the reason a line
   * call leaves it alone: picking the new line would swap in the Route panel
   * and unmount the very buttons just pressed, and a Coach trying a slant and
   * then a curl is doing exactly that.
   */
  const runQuickCall = (presetKey: string, kind: "route" | "line"): void => {
    const shown = editorStore.getSnapshot().document;
    const playerId = pickedItems(interactionRef.current.pick).find(
      (item) => item.kind === "player",
    )?.id;
    if (playerId === undefined) return;
    putInspectorAway();
    const command = runPanelEdit(
      (document, createId) =>
        kind === "route"
          ? applyPlayerRoutePresetCommand(document, playerId, presetKey, () =>
              createId("path"),
            )
          : applyLinePresetCommand(document, [playerId], presetKey, createId),
      {},
    );
    if (kind === "route") {
      sayKeptName(command, shown, baseRouteOf(shown, playerId)?.id);
    }
  };
  /**
   * A call off a catalogue put on a line the Coach has picked out. A route is
   * reshaped in place, keeping its forks and everything the Coach wrote on
   * it. A block or a drop is a whole call rather than a shape, so it replaces
   * what the man was doing — which is what the original does, and why the two
   * go through different commands.
   */
  const runLinePreset = (pathId: string, presetKey: string): void => {
    const shown = editorStore.getSnapshot().document;
    const route = shown.paths.find(({ id }) => id === pathId)?.kind === "route";
    putInspectorAway();
    const command = runPanelEdit(
      (document, createId) => {
        const line = document.paths.find(({ id }) => id === pathId);
        return line?.kind === "route"
          ? applyRoutePresetCommand(document, pathId, presetKey)
          : applyLinePresetCommand(
              document,
              line ? [line.playerId] : [],
              presetKey,
              createId,
            );
      },
      {
        pick: {
          kind: "items",
          items: route
            ? [{ kind: "path", id: pathId }]
            : pickedItems(interactionRef.current.pick),
        },
      },
    );
    if (route) sayKeptName(command, shown, pathId);
  };
  /**
   * The original offers the draw-a-route dot on the selected or hovered
   * Player, under the select tool, when nothing is being drawn or dragged.
   * Only a man who runs routes gets one: a defender or a lineman has none.
   */
  const routeDotCandidate =
    activeTool === "select" &&
    !interaction.drawing &&
    interaction.gesture.kind === "idle"
      ? (selection.find(({ kind }) => kind === "player")?.id ?? hoveredPlayerId)
      : undefined;
  const routeDotMan =
    routeDotCandidate === undefined
      ? undefined
      : editor.document.players.find(({ id }) => id === routeDotCandidate);
  const routeDotPlayerId =
    routeDotMan && canDrawLine(editor.document, "route", routeDotMan)
      ? routeDotMan.id
      : undefined;

  /**
   * What a screen pixel is worth in yards. It changes with the camera and
   * with the size of the screen, and this is measured from both — so a
   * tolerance the original wrote in pixels stays that many pixels under the
   * Coach's finger wherever he is working.
   */
  const fieldScreenScale = () => {
    // Measured now, like the pointer is, rather than read from the last
    // resize the observer reported: WebKit can report the field part way
    // through its first layout and not again, and a field thought four times
    // smaller than it is gives a finger four times the reach, so a tap on a
    // line picks the man beside it.
    const drawnWidth = fieldSvgRef.current?.getBoundingClientRect().width;
    const zoom =
      (drawnWidth && drawnWidth > 0 ? drawnWidth : fieldWidthPx) /
      cameraRef.current.width;
    return {
      lateralPixelsPerYard: scene.viewport.lateralPixelsPerYard * zoom,
      depthPixelsPerYard: scene.viewport.depthPixelsPerYard * zoom,
    };
  };
  /**
   * On a desktop, a man picked out on his own brings back the inspector the
   * Coach folded: his assignments are what he picked him for. So does a line
   * (ADR 0080) — its panel is where its type, its coaching and its look are
   * set, and a click on it is how the Coach asks for that. A tablet's drawer
   * and a phone's sheet keep their own rules for both.
   *
   * A note picked out on its own brings out its Text panel everywhere — the
   * folded inspector, the tablet's drawer, the phone's sheet full — since
   * what it says is only written there.
   */
  const revealPick = (selection: readonly FieldItemRef[]): void => {
    if (selection.length !== 1) return;
    const { kind } = selection[0]!;
    if (kind === "label") {
      if (phoneWorkspace) setSheetSnap("full");
      else setInspectorOpen(true);
    } else if (
      (kind === "player" || kind === "path") &&
      // The new shell's panel slides over an upright iPad's field for the
      // man or line picked (board 10), and goes when the Coach taps past it.
      (!inspectorFloats || nextTablet)
    ) {
      setInspectorOpen(true);
    } else {
      return;
    }
    swallowRestOfPress(inspectorRef);
  };
  const dispatchField = (event: FieldInteractionEvent): void => {
    const previous = interactionRef.current;
    const context = {
      screenScale: fieldScreenScale(),
      snap: { enabled: snapEnabled, grid: "off" },
      tool: interactionTool(activeTool),
      depthWindow: fieldDepthWindow(scene.viewport),
    } as const;
    // Run on the Play on screen for the model the Coach sees at once, and
    // again on the Play its turn in the save queue finds, for the command.
    const interact = (document: PlayDocument, createId: CreateId) => {
      // The scene is only consulted for hit tests, so build it on demand.
      let renderScene: RenderScene | undefined;
      return fieldInteraction(previous, event, {
        ...context,
        document,
        get scene() {
          renderScene ??= buildRenderScene(document, { presentation });
          return renderScene;
        },
        createId,
      });
    };
    const ids = repeatableIds();
    const result = interact(editorStore.getSnapshot().document, ids.create);
    interactionRef.current = result.model;
    const hold =
      !result.command &&
      !result.requestedTool &&
      !result.editingLabelId &&
      livePaintCanHold(previous, result.model);
    if (!hold) setInteraction(result.model);
    // A click, not a drag: a man dragged was only being moved.
    if (event.type === "pointer-up" && previous.gesture.kind === "pressing") {
      revealPick(pickedItems(result.model.pick));
    }
    if (result.command) {
      pendingCommitPaintRef.current = true;
      const shown = result.command;
      markInsertsPending(shown);
      let landed: PlayCommand | undefined;
      void editorStore
        .applyEdit((document) => {
          landed = interact(document, ids.again()).command;
          return landed;
        })
        .then(() => {
          dropUnmadeInserts(shown, landed);
          if (landed) playbook.maybeBroadcast(landed);
        })
        .catch(() => undefined);
    }
    // Finishing a route hands the Coach back the select tool, as the
    // original does, so the route he just drew is his to adjust.
    if (result.requestedTool) setActiveTool(result.requestedTool);
    // A note just placed is typed into at once, so its panel comes out with
    // it and the caret can land in the text.
    if (result.editingLabelId) {
      askToType("note-text", result.editingLabelId);
      revealPick([{ kind: "label", id: result.editingLabelId }]);
    }
    publishLiveVisualsRef.current(result.model);
  };
  const livePaintFromModel = (
    model: FieldInteractionModel,
    metrics?: PaintLoopSample,
  ): LiveFieldPaint => {
    const document = editorStore.getSnapshot().document;
    const liveCamera =
      panRef.current !== undefined || pinchRef.current !== undefined;
    const paint: LiveFieldPaint = {
      ...(liveCamera ? { camera: cameraRef.current } : {}),
      ...(metrics === undefined ? {} : { metrics }),
    };
    if (model.gesture.kind === "moving") {
      const delta = projectTranslation(
        model.gesture.translation,
        scene.viewport,
      );
      const affected = affectedLiveEntities(document, model.gesture.items);
      return {
        ...paint,
        move: { dx: delta.x, dy: delta.y, ...affected },
      };
    }
    if (model.gesture.kind === "pressing" || model.gesture.kind === "marquee") {
      heldLiveRef.current = undefined;
    }
    const handlePath = liveHandlePath(model.gesture);
    if (handlePath) {
      const strokes = [
        ...buildPathStrokes(
          handlePath.id,
          handlePath.points,
          handlePath.style,
          scene.viewport,
        ),
        ...handlePath.branches.flatMap((branch, index) => {
          const start = handlePath.points[branch.fromIndex];
          if (!start) return [];
          return [
            ...buildPathStrokes(
              `${handlePath.id}-branch-${index}`,
              [start, ...branch.points],
              branch.style,
              scene.viewport,
            ),
          ];
        }),
      ];
      return { ...paint, pathStrokes: strokes };
    }
    if (
      model.gesture.kind === "idle" &&
      pendingCommitPaintRef.current &&
      heldLiveRef.current
    ) {
      return { ...heldLiveRef.current, ...paint };
    }
    return paint;
  };
  const publishLiveVisuals = (
    model: FieldInteractionModel,
    metrics?: PaintLoopSample,
  ): void => {
    if (model.gesture.kind === "idle" && !pendingCommitPaintRef.current) {
      heldLiveRef.current = undefined;
    }
    const paint = livePaintFromModel(model, metrics);
    if (
      (paint.move || paint.pathStrokes) &&
      (model.gesture.kind !== "idle" || pendingCommitPaintRef.current)
    ) {
      heldLiveRef.current = paint;
    }
    livePreviewRef.current = paint;
    if (fieldSvgRef.current) applyLiveFieldPaint(fieldSvgRef.current, paint);
    liveStore.notify(model);
  };
  const flushLivePaint = (): void => {
    const pending = pendingPointersRef.current;
    pendingPointersRef.current = [];
    for (const event of pending) dispatchFieldRef.current(event);
    const model = interactionRef.current;
    const metrics = paintLoop.sample();
    publishLiveVisuals(model, metrics.frames > 0 ? metrics : undefined);
  };
  const scheduleLivePaint = (inputAtMs: number): void => {
    paintLoop.schedule(inputAtMs, flushLivePaint);
  };
  // The keyboard listener registers once per menu state; these refs keep it
  // dispatching against the current closure and reading the live drawing.
  const dispatchFieldRef = useRef(dispatchField);
  const drawingRef = useRef(interaction.drawing);

  /** Switching tools abandons any route in progress, as the original does. */
  const selectTool = (tool: Tool): void => {
    if (interactionRef.current.drawing) dispatchField({ type: "escape" });
    setActiveTool(tool);
  };
  const selectToolRef = useRef(selectTool);
  /**
   * A line by hand begins at the man's stance and takes its breaks from the
   * field (ADR 0052). The Text tool is put down first: a line is drawn under
   * Select, and a sheet or drawer over the field goes so the field is there
   * to draw on.
   */
  const startDrawingFrom = (playerId: string, kind: FieldDrawingKind): void => {
    if (interactionRef.current.drawing) return;
    // A key asks for a line his inspector may not offer: R on a defender, M
    // or R on a lineman, Z on offense. Nothing starts, and nothing closes.
    const man = editorStore
      .getSnapshot()
      .document.players.find(({ id }) => id === playerId);
    if (!man || !canDrawLine(editorStore.getSnapshot().document, kind, man)) {
      return;
    }
    setActiveTool("select");
    // The field has to be there to draw on: a phone's sheet drops to its
    // peek, a tablet's drawer goes.
    if (phoneWorkspace) setSheetSnap("peek");
    else if (inspectorFloats) setInspectorOpen(false);
    dispatchField({ type: "start-drawing", kind, playerId, mode: drawingMode });
  };
  const startDrawingFromSelection = (kind: FieldDrawingKind): void => {
    const men = pickedItems(interactionRef.current.pick).filter(
      (item) => item.kind === "player",
    );
    if (men.length !== 1) return;
    startDrawingFrom(men[0]!.id, kind);
  };
  const startDrawingFromSelectionRef = useRef(startDrawingFromSelection);
  useEffect(() => {
    dispatchFieldRef.current = dispatchField;
    drawingRef.current = interaction.drawing;
    selectToolRef.current = selectTool;
    startDrawingFromSelectionRef.current = startDrawingFromSelection;
    publishLiveVisualsRef.current = publishLiveVisuals;
  });
  useEffect(() => () => paintLoop.cancel(), [paintLoop]);

  // An undo, redo, or restore may remove what the selection points at.
  useEffect(() => {
    const pending = pendingInsertsRef.current;
    for (const id of [...pending]) {
      const arrived =
        editor.document.players.some((entity) => entity.id === id) ||
        editor.document.paths.some((entity) => entity.id === id) ||
        editor.document.labels.some((entity) => entity.id === id);
      if (arrived) pending.delete(id);
    }
    const pruned = pruneFieldSelection(
      interactionRef.current,
      editor.document,
      pending,
    );
    if (pruned !== interactionRef.current) {
      interactionRef.current = pruned;
      setInteraction(pruned);
    }
  }, [editor.document]);

  /**
   * Client pixels to field yards. Measured against the field element itself
   * rather than the event target, because a handle's own rect is a target
   * too and would otherwise supply the wrong frame.
   */
  const framePointFromClient = (clientX: number, clientY: number) => {
    const bounds = fieldSvgRef.current?.getBoundingClientRect();
    if (!bounds) return { x: 0, y: 0 };
    const live = cameraRef.current;
    // Through the camera, not the whole frame: what a client pixel is worth
    // depends on how much of the frame is on screen.
    return {
      x: live.x + ((clientX - bounds.left) / bounds.width) * live.width,
      y: live.y + ((clientY - bounds.top) / bounds.height) * live.height,
    };
  };
  const fieldPointFromClient = (clientX: number, clientY: number) =>
    unprojectPoint(framePointFromClient(clientX, clientY), scene.viewport);
  const fieldPointerInput = (event: {
    clientX: number;
    clientY: number;
    pointerId: number;
    shiftKey: boolean;
    metaKey?: boolean;
    ctrlKey?: boolean;
    button: number;
    pointerType: string;
  }) => ({
    point: fieldPointFromClient(event.clientX, event.clientY),
    pointerId: event.pointerId,
    shiftKey: event.shiftKey,
    // ⌘ or Ctrl held through a drag puts a man exactly where the pointer
    // does, the way a design tool lets a shape go unsnapped (ADR 0073).
    free: event.metaKey === true || event.ctrlKey === true,
    button: event.button,
    pointerType: event.pointerType,
  });
  /**
   * What the Coach pointed at, if anything he can act on. Labels are left out
   * because the original opens this menu over a Player or a route only.
   */
  const pointedAt = (
    clientX: number,
    clientY: number,
    pointerType?: string,
  ) => {
    const document = editorStore.getSnapshot().document;
    const found = hitTestField(
      buildRenderScene(document, { presentation }),
      fieldPointFromClient(clientX, clientY),
      // In screen pixels, zoom included, as the press itself is measured: a
      // phone draws the field small, and in the frame's own pixels a finger's
      // reach there would shrink to a fraction of what selects the man.
      fieldScreenScale(),
      // A finger is allowed the same wider reach here as it is everywhere
      // else; asking with mouse precision would make the menu the one thing
      // on the field a touch had to be accurate to open.
      fieldHitOptions(pointerType),
    );
    return found?.item.kind === "label" ? undefined : found?.item;
  };
  const openContextMenu = (
    clientX: number,
    clientY: number,
    pointerType?: string,
  ): void => {
    const item = pointedAt(clientX, clientY, pointerType);
    if (!item) return;
    dispatchField({ type: "point-at", item });
    // Held clear of the far edges, at the original's own margin, so a menu
    // opened near the corner is still whole.
    setContextMenu({
      x: Math.round(Math.min(clientX, globalThis.innerWidth - 210)),
      y: Math.round(Math.min(clientY, globalThis.innerHeight - 210)),
    });
  };
  const cancelLongPress = (): void => {
    if (longPressRef.current === undefined) return;
    clearTimeout(longPressRef.current);
    longPressRef.current = undefined;
  };
  /** Remember what touched the field, and size its targets for it. */
  const noteStylus = (next: StylusState): void => {
    stylusRef.current = next;
    setPrecisePointer(stylusIsPrecise(next, deviceIsCoarse()));
  };
  /** Give up whatever the fingers had started, without touching the pen's. */
  const abandonTouchGesture = (): void => {
    touchesRef.current.clear();
    pinchRef.current = undefined;
    panRef.current = undefined;
    cancelLongPress();
    dispatchField({ type: "pointer-cancel" });
  };
  /**
   * Picking a defender's man on the field. The field has to be in view for
   * it, so a phone's sheet drops to its peek and a tablet's drawer closes,
   * and a hidden shadow offense comes back. Pressing again puts it down.
   */
  const startCoverPick = (defenderId: string): void => {
    if (coverPickRef.current === defenderId) {
      setCoverPick(undefined);
      return;
    }
    if (phoneWorkspace) setSheetSnap("peek");
    if (inspectorFloats && !phoneWorkspace) setInspectorOpen(false);
    if (editor.document.unit === "defense") showShadow();
    setCoverPick(defenderId);
  };
  /**
   * A press while a man is being picked: the receiver nearest it, within a
   * finger's reach, is the man; anywhere else puts the pick down.
   */
  const pickCoverAt = (point: Coordinate, pointerType?: string): void => {
    const defenderId = coverPickingFor();
    setCoverPick(undefined);
    if (defenderId === undefined) return;
    const shown = editorStore.getSnapshot().document;
    const reach = fieldHitOptions(pointerType).playerRadiusPx;
    const scale = fieldScreenScale();
    let picked: { readonly id: string; readonly px: number } | undefined;
    for (const { player } of coverableReceivers(shown)) {
      const px = screenDistancePx(player.position, point, scale);
      if (px <= reach && (!picked || px < picked.px)) {
        picked = { id: player.id, px };
      }
    }
    if (!picked) return;
    const receiverId = picked.id;
    queueEdit((document) =>
      coverReceiverCommand(document, defenderId, receiverId),
    );
  };
  const onFieldPointerDown = (event: React.PointerEvent<Element>) => {
    // The hand holding a Pencil rests on the glass. While the tip is down,
    // everything else touching the screen is that hand.
    if (stylusRejects(stylusRef.current, event.pointerType)) return;
    if (coverPickingFor() !== undefined) {
      pickCoverAt(
        fieldPointFromClient(event.clientX, event.clientY),
        event.pointerType,
      );
      return;
    }
    // And the heel of it usually lands first, so by the time the tip arrives
    // the field may already believe it is being panned. It is not.
    if (penInterrupts(stylusRef.current, event.pointerType))
      abandonTouchGesture();
    noteStylus(stylusDown(stylusRef.current, event.pointerType));
    paintLoop.reset();
    // A press is where the pointer is now. The field takes it from here, so
    // the leave of a man it was over may never arrive; what the press picks
    // is what offers the dot, not a hover left behind.
    setHoveredPlayerId(undefined);
    try {
      // The field takes the gesture, even one pressed on the card around it.
      (fieldSvgRef.current ?? event.currentTarget).setPointerCapture(
        event.pointerId,
      );
    } catch {
      // Capture is best-effort; the gesture survives without it.
    }
    if (event.pointerType === "touch") {
      touchesRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      if (touchesRef.current.size === 2) {
        // A second finger turns the gesture into a pinch, so whatever the
        // first one had started is abandoned rather than dragged along.
        pinchRef.current = pinchOf();
        panRef.current = undefined;
        cancelLongPress();
        dispatchField({ type: "pointer-cancel" });
        return;
      }
      // A third finger joins the pinch and does nothing of its own. Two are
      // what a pinch is measured between, and the rest of the hand landing
      // must not start something underneath it.
      if (touchesRef.current.size > 2) {
        cancelLongPress();
        return;
      }
    }
    // The Hand moves the field from wherever it is pressed, a man included,
    // and edits nothing (ADR 0079). Held space or a held alt is a moment's
    // Hand — the gestures every drawing tool has trained into him. So is a
    // finger, once a Pencil has been out: the tip draws and the hand moves
    // the field, which is what ADR 0016 means by leaving touch the viewport.
    // A middle-mouse drag does the same — the Figma way to pan without
    // giving up the primary button or hunting for a modifier. Under Select a
    // finger on the grass draws a box, as a mouse does.
    if (
      activeTool === "pan" ||
      spaceHeldRef.current ||
      event.altKey ||
      event.button === 1 ||
      touchNavigates(stylusRef.current, event.pointerType)
    ) {
      if (spaceHeldRef.current) spacePannedRef.current = true;
      panRef.current = { x: event.clientX, y: event.clientY };
      cancelLongPress();
      return;
    }
    if (playbackRef.current.playing) {
      runPlayback(pausePlayback(playbackRef.current));
    }
    dispatchField({ type: "pointer-down", input: fieldPointerInput(event) });
    flushLivePaint();
    cancelLongPress();
    // A mouse has a button for this; every other pointer holds still instead.
    // Not while a line is in hand: a finger resting on his stance before it
    // draws is starting the line, not asking about the man.
    if (
      event.pointerType === "mouse" ||
      event.button !== 0 ||
      interactionRef.current.drawing
    )
      return;
    const { clientX, clientY, pointerType } = event;
    longPressRef.current = setTimeout(() => {
      longPressRef.current = undefined;
      openContextMenu(clientX, clientY, pointerType);
    }, LONG_PRESS_MS);
  };
  const onFieldPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (
      event.pointerType === "touch" &&
      touchesRef.current.has(event.pointerId)
    ) {
      touchesRef.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
    }
    const pinch = pinchRef.current;
    if (pinch && touchesRef.current.size >= 2) {
      const now = pinchOf();
      if (!now) return;
      const element = fieldSvgRef.current;
      const perPixel = cameraRef.current.width / (element?.clientWidth ?? 1);
      const anchor = framePointFromClient(now.midX, now.midY);
      cameraRef.current = panCamera(
        zoomCamera(
          cameraRef.current,
          pinch.distance / now.distance,
          EDITOR_FRAME,
          anchor,
        ),
        -(now.midX - pinch.midX) * perPixel,
        -(now.midY - pinch.midY) * perPixel,
        EDITOR_FRAME,
      );
      pinchRef.current = now;
      scheduleLivePaint(event.timeStamp);
      return;
    }
    const from = panRef.current;
    if (from) {
      const perPixel =
        cameraRef.current.width / (fieldSvgRef.current?.clientWidth ?? 1);
      panRef.current = { x: event.clientX, y: event.clientY };
      cameraRef.current = panCamera(
        cameraRef.current,
        -(event.clientX - from.x) * perPixel,
        -(event.clientY - from.y) * perPixel,
        EDITOR_FRAME,
      );
      scheduleLivePaint(event.timeStamp);
      return;
    }
    // The hand that was resting while the Pencil drew is still resting when it
    // comes up, and it slides. Its press was refused, so the machine has no
    // gesture of its own to end — but a route left part-drawn would follow it
    // anyway, which is the one thing a rejected palm can still reach.
    if (touchNavigates(stylusRef.current, event.pointerType)) return;
    const drawing = interactionRef.current.drawing;
    // Any stroke being traced — free, off the dot, or off the end of a line
    // clicked in breaks — keeps every sample; bending a break needs the last.
    const keepEverySample =
      drawing !== undefined &&
      (drawing.strokeFrom !== undefined || drawing.initialDrag !== undefined);
    const samples = event.nativeEvent.getCoalescedEvents?.() ?? [];
    const moves = (samples.length > 0 ? samples : [event]).map(
      (sample): FieldInteractionEvent => ({
        type: "pointer-move",
        input: fieldPointerInput(sample),
      }),
    );
    pendingPointersRef.current = keepEverySample
      ? [...pendingPointersRef.current, ...moves]
      : moves.slice(-1);
    scheduleLivePaint(event.timeStamp);
    // Asked after the move, not before it: this very event is what turns a
    // still press into a drag, and reading the gesture first would always find
    // the press it is about to stop being. The pending move is the authority;
    // flush it before reading whether the press survived.
    //
    // The original allowed six pixels of tremor before giving up on the menu.
    // Production asks the machine instead, which lets go at a finger's tap
    // slop, or two pixels for a Pencil — one press cannot both be dragging a
    // man and offering a menu about him, and the machine is what already
    // decides which of those is happening.
    if (interactionRef.current.gesture.kind === "pressing") {
      paintLoop.flush();
    }
    if (interactionRef.current.gesture.kind !== "pressing") cancelLongPress();
  };
  const onFieldPointerUp = (event: FieldPointerEvent) => {
    const rejected = stylusRejects(stylusRef.current, event.pointerType);
    noteStylus(stylusUp(stylusRef.current, event.pointerType));
    if (rejected) return;
    cancelLongPress();
    const pinching = pinchRef.current !== undefined;
    touchesRef.current.delete(event.pointerId);
    if (touchesRef.current.size < 2) pinchRef.current = undefined;
    // A pinch that loses a finger becomes a pan under the one still down. It
    // is picked up where that finger actually is, so the field does not jump
    // to wherever the pinch started.
    const [remaining] = touchesRef.current.values();
    if (pinching && remaining && touchesRef.current.size === 1) {
      panRef.current = { ...remaining };
      return;
    }
    if (panRef.current || pinching) {
      panRef.current = undefined;
      setCamera(cameraRef.current);
      return;
    }
    paintLoop.flush();
    dispatchField({ type: "pointer-up", input: fieldPointerInput(event) });
    flushLivePaint();
  };
  const onFieldContextMenu = (event: React.MouseEvent<SVGSVGElement>) => {
    // The field's own menu replaces the browser's over a Player or a route,
    // and over open grass the browser keeps it.
    if (!pointedAt(event.clientX, event.clientY, "mouse")) return;
    event.preventDefault();
    openContextMenu(event.clientX, event.clientY, "mouse");
  };
  const onHandleDown = (
    handle: FieldHandleRef,
    event: React.PointerEvent,
  ): void => {
    // Under the Hand a handle is just more field: the press goes on to it
    // and moves the view, and the line stays as it was drawn (ADR 0079).
    if (activeTool === "pan" && !interactionRef.current.drawing) return;
    // The handle owns this press; the field must not also start a move.
    event.stopPropagation();
    if (stylusRejects(stylusRef.current, event.pointerType)) return;
    // Which means the field never sees it, so the pointer in hand is recorded
    // here too — otherwise a Pencil that only ever grabs handles would keep
    // being handed a finger's targets.
    if (penInterrupts(stylusRef.current, event.pointerType))
      abandonTouchGesture();
    noteStylus(stylusDown(stylusRef.current, event.pointerType));
    const target = fieldSvgRef.current;
    try {
      target?.setPointerCapture(event.pointerId);
    } catch {
      // Capture is best-effort; the drag survives without it.
    }
    dispatchField({
      type: "handle-down",
      handle,
      input: fieldPointerInput(event),
    });
    paintLoop.reset();
    flushLivePaint();
  };
  const onFieldDoubleClick = (event: React.MouseEvent<SVGSVGElement>) => {
    if (interactionRef.current.drawing) {
      dispatchField({ type: "finish-drawing" });
      return;
    }
    // The Hand edits nothing, so two presses on a route add no break.
    if (activeTool === "pan") return;
    // Double-clicking the selected route adds a break where the Coach
    // pointed, the way the original did.
    const selected = pickedItems(interactionRef.current.pick).find(
      ({ kind }) => kind === "path",
    );
    if (!selected) return;
    dispatchField({
      type: "insert-node",
      pathId: selected.id,
      point: fieldPointFromClient(event.clientX, event.clientY),
    });
  };
  const onFieldPointerCancel = (event: FieldPointerEvent) => {
    const rejected = stylusRejects(stylusRef.current, event.pointerType);
    noteStylus(stylusUp(stylusRef.current, event.pointerType));
    if (rejected) return;
    touchesRef.current.delete(event.pointerId);
    if (touchesRef.current.size < 2) pinchRef.current = undefined;
    panRef.current = undefined;
    dispatchField({ type: "pointer-cancel" });
    flushLivePaint();
  };
  /** Whether a pointer is one the field is still holding down. */
  const fieldHoldsPointer = (pointerId: number): boolean => {
    const { gesture, drawing } = interactionRef.current;
    return (
      touchesRef.current.has(pointerId) ||
      ("pointerId" in gesture && gesture.pointerId === pointerId) ||
      drawing?.initialDrag?.pointerId === pointerId
    );
  };
  const fieldReleaseRef = useRef({
    up: onFieldPointerUp,
    cancel: onFieldPointerCancel,
    holds: fieldHoldsPointer,
  });
  useEffect(() => {
    fieldReleaseRef.current = {
      up: onFieldPointerUp,
      cancel: onFieldPointerCancel,
      holds: fieldHoldsPointer,
    };
  });
  // The field captures every press, but WebKit does not always keep the lift
  // with it. On a phone held sideways a press on a man brings the Quick calls
  // tray up under the finger, and the lift is delivered to the tray. Unheard,
  // the field would hold that press, and the finger it believes is still
  // down, for good — every tap after it taken for the second finger of a
  // pinch. So a lift the field missed is handed to it from the window.
  useEffect(() => {
    const missed = (event: PointerEvent): boolean => {
      const field = fieldSvgRef.current;
      if (!field) return false;
      if (event.target instanceof Node && field.contains(event.target)) {
        return false;
      }
      return fieldReleaseRef.current.holds(event.pointerId);
    };
    const up = (event: PointerEvent) => {
      if (missed(event)) fieldReleaseRef.current.up(event);
    };
    const cancel = (event: PointerEvent) => {
      if (missed(event)) fieldReleaseRef.current.cancel(event);
    };
    globalThis.addEventListener("pointerup", up);
    globalThis.addEventListener("pointercancel", cancel);
    return () => {
      globalThis.removeEventListener("pointerup", up);
      globalThis.removeEventListener("pointercancel", cancel);
    };
  }, []);
  const commitPlayName = () => {
    void editorStore.commitPlayName().catch(() => undefined);
  };
  // The acknowledgement is a status, not a durability button: the only thing
  // to press is a retry when a local save failed (ADR 0012).
  const retrySave = () => {
    if (editor.localSave.phase !== "error") return;
    void editorStore.retryLocalSave().catch(() => undefined);
  };
  // While a write is failing, the Coach's latest edits exist only on this
  // screen: a reload or a closed tab would throw them away without a word
  // (issue #152). The browser's own leave-this-page prompt stands in the
  // way until a retry lands.
  const saveFailing = editor.localSave.phase === "error";
  useEffect(() => {
    if (!saveFailing) return;
    const askFirst = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Engines before the standard read a set returnValue as the ask.
      event.returnValue = true;
    };
    globalThis.addEventListener("beforeunload", askFirst);
    return () => globalThis.removeEventListener("beforeunload", askFirst);
  }, [saveFailing]);
  const createVersion = (label: string) => {
    void editorStore.createVersion(label).catch(() => undefined);
  };
  const restoreVersion = (revisionId: string) => {
    void editorStore.restoreVersion(revisionId).catch(() => undefined);
  };
  const releaseStorage = () => {
    void runtime
      .releaseDerivedStorage()
      .then(setFreedStorage)
      .catch(() => undefined);
  };
  const undo = () => {
    void editorStore.undo().catch(() => undefined);
  };
  const redo = () => {
    void editorStore.redo().catch(() => undefined);
  };
  const focused = !railOpen && !inspectorOpen && !sidebarOpen;
  /** What ⌘. reads: on in Focus mode, so the key brings the panels back. */
  const focusedRef = useRef(focused);
  useEffect(() => {
    focusedRef.current = focused;
  });
  const toggleMenu = (menu: Exclude<Menu, null>) =>
    setOpenMenu((current) => (current === menu ? null : menu));
  const setPanels = (shown: boolean) => {
    setRailOpen(shown);
    setInspectorOpen(shown);
    setSidebarOpen(shown);
  };

  /**
   * What each Clear would take. The original greys a Clear from the same
   * number that would run it, so a button never looks dead and still takes a
   * click; here the answer is the command itself, and no command means no
   * action, which is what leaves the button disabled.
   */
  const erasures = useMemo(() => {
    const built = {} as Record<PlayErasure, PlayCommand | undefined>;
    for (const erasure of playErasures) {
      built[erasure] = playErasureCommand(editor.document, erasure);
    }
    return built;
  }, [editor.document]);
  const clearAction = (erasure: PlayErasure): (() => void) | undefined => {
    const command = erasures[erasure];
    if (!command) return undefined;
    return () => {
      setOpenMenu(null);
      // Said where he is looking, as a concept or a call is: what went, and
      // that the names the lines gave went with them (issue #153). Its Undo
      // takes all of it back in one step.
      setToast(clearedWords(command));
      void editorStore
        .applyEdit((document) => playErasureCommand(document, erasure))
        .catch(() => undefined);
    };
  };

  /**
   * Everything on the field, in the order a Coach would read it out: his men
   * first, then what each of them is asked to do, then the notes. Stepping
   * through it is the only way to reach a Player without a pointer, which
   * ADR 0016 asks of every one of these.
   */
  const fieldItems: readonly FieldItemRef[] = useMemo(
    () => [
      ...editor.document.players.map(({ id }) => ({
        kind: "player" as const,
        id,
      })),
      ...editor.document.paths.map(({ id }) => ({ kind: "path" as const, id })),
      ...editor.document.labels.map(({ id }) => ({
        kind: "label" as const,
        id,
      })),
    ],
    [editor.document],
  );
  const pickFieldItem = (item: FieldItemRef): void => {
    focusInteraction({ pick: { kind: "items", items: [item] } });
    revealPick([item]);
  };
  /** What each of them is called, said the way a Coach would say it aloud. */
  const fieldItemName = (item: FieldItemRef): string =>
    (item.kind === "player"
      ? scene.players.find(({ id }) => id === item.id)?.ariaLabel
      : item.kind === "path"
        ? scene.paths.find(({ id }) => id === item.id)?.ariaLabel
        : scene.labels.find(({ id }) => id === item.id)?.ariaLabel) ??
    item.kind;
  const activeItem = selection[0];
  /**
   * What was just picked, said out loud. The halo is the answer for anybody
   * who can see it; this is the same answer for anybody who cannot, and it
   * says how many when he has picked more than one.
   */
  const activeItemName = activeItem
    ? `${fieldItemName(activeItem)}${
        selection.length > 1 ? `, and ${selection.length - 1} more` : ""
      }`
    : "Nothing picked";

  /**
   * A wheel pushes the field in and out about the pointer. A trackpad swipe
   * moves it instead — sideways on its own, and sideways from a held shift,
   * which is the gesture every drawing tool has trained into him.
   */
  /** The two fingers as one gesture: how far apart, and where between them. */
  const pinchOf = () => {
    const [first, second] = [...touchesRef.current.values()];
    if (!first || !second) return undefined;
    return {
      distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
      midX: (first.x + second.x) / 2,
      midY: (first.y + second.y) / 2,
    };
  };

  const onFieldWheel = (event: React.WheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    const acrossFirst =
      event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
    if (acrossFirst) {
      const perPixel =
        cameraRef.current.width / (fieldSvgRef.current?.clientWidth ?? 1);
      const across =
        event.shiftKey && event.deltaX === 0 ? event.deltaY : event.deltaX;
      const down = event.shiftKey && event.deltaX === 0 ? 0 : event.deltaY;
      setCamera((current) =>
        panCamera(current, across * perPixel, down * perPixel, EDITOR_FRAME),
      );
      return;
    }
    const anchor = framePointFromClient(event.clientX, event.clientY);
    setCamera((current) =>
      zoomCamera(
        current,
        event.deltaY > 0 ? 1.12 : 1 / 1.12,
        EDITOR_FRAME,
        anchor,
      ),
    );
  };

  /**
   * Shows what he picked, or the whole field when he picked nothing. Read
   * from the live Play and the live selection rather than from the render
   * that offered the button, so the keyboard and the palette agree with it.
   */
  const showSelection = (): void => {
    const document = editorStore.getSnapshot().document;
    const bounds = selectionFrameBounds(
      document,
      pickedItems(interactionRef.current.pick),
      createSvgProjection(document.fieldProfile),
    );
    setCamera(
      bounds ? cameraForBounds(bounds, EDITOR_FRAME) : fitCamera(EDITOR_FRAME),
    );
  };
  const showTheBall = (): void => {
    const document = editorStore.getSnapshot().document;
    const at = projectCoordinate(
      ballPosition(document),
      createSvgProjection(document.fieldProfile),
    );
    setCamera((current) => centreCamera(current, at, EDITOR_FRAME));
  };

  /**
   * The verbs the palette names, each one unavailable exactly when it would
   * do nothing — the same rule the Clear menu and the reorder items use, so
   * grey and inert always come from one answer.
   */
  const selectedPlayerIds = selection
    .filter(({ kind }) => kind === "player")
    .map(({ id }) => id);
  const alignAction = (
    alignment: PlayerAlignment,
  ): (() => void) | undefined => {
    if (!alignPlayersCommand(editor.document, selectedPlayerIds, alignment))
      return undefined;
    return () => {
      void editorStore
        .applyEdit((document) =>
          alignPlayersCommand(document, selectedPlayerIds, alignment),
        )
        .catch(() => undefined);
    };
  };
  const groupAction = ((): (() => void) | undefined => {
    if (!groupSelectionCommand(editor.document, selection, createStableId))
      return undefined;
    return () => {
      void editorStore
        .applyEdit((document) =>
          groupSelectionCommand(document, selection, createStableId),
        )
        .catch(() => undefined);
    };
  })();
  const ungroupAction = ((): (() => void) | undefined => {
    if (!ungroupSelectionCommand(editor.document, selection)) return undefined;
    return () => {
      void editorStore
        .applyEdit((document) => ungroupSelectionCommand(document, selection))
        .catch(() => undefined);
    };
  })();
  /** The one line the Coach has picked out, for the verbs that need just one. */
  const lonePathId =
    selection.length === 1 && selection[0]?.kind === "path"
      ? selection[0].id
      : undefined;
  const reverseAction = ((): (() => void) | undefined => {
    if (!lonePathId) return undefined;
    if (!reverseRouteCommand(editor.document, lonePathId)) return undefined;
    return () => {
      void editorStore
        .applyEdit((document) => reverseRouteCommand(document, lonePathId))
        .catch(() => undefined);
    };
  })();
  /**
   * Marking how deep a break is. Built from the live Play inside the handler,
   * the way the other verbs that follow the Coach onto what they made are,
   * so nothing is captured while the panel is being drawn.
   */
  const addDepthMarker = (): void => {
    const model = interactionRef.current;
    const picked = pickedItems(model.pick);
    const pathId =
      picked.length === 1 && picked[0]?.kind === "path"
        ? picked[0].id
        : undefined;
    if (!pathId) return;
    const segment = routePart(model.pick).segment;
    runPanelEdit(
      (document, createId) =>
        addDepthLabelCommand(
          document,
          pathId,
          segment === undefined ? undefined : segment + 1,
          createId,
        ),
      (command) => {
        const [labelId] = insertedEntityIds(command);
        return labelId
          ? { pick: { kind: "items", items: [{ kind: "label", id: labelId }] } }
          : {};
      },
    );
  };
  const depthLabelAction = ((): (() => void) | undefined => {
    if (!lonePathId) return undefined;
    const command = addDepthLabelCommand(
      editor.document,
      lonePathId,
      pickedPart.segment === undefined ? undefined : pickedPart.segment + 1,
      createStableId,
    );
    return command ? addDepthMarker : undefined;
  })();

  /** Which set is on the field, by name, as the browser and the panel say it. */
  const onFieldFormation = useMemo(
    () => currentFormation(editor.document, allFormations),
    [allFormations, editor.document],
  );
  const zoomPercentage = Math.round(cameraZoom(camera, EDITOR_FRAME) * 100);
  const formationStatus =
    selection.length > 0 || interaction.drawing
      ? ""
      : editor.document.players.some(({ unit }) => unit !== "defense")
        ? onFieldFormation
          ? `${onFieldFormation.name.toUpperCase()} · ${onFieldFormation.personnelLabel}`
          : "CUSTOM ALIGNMENT"
        : "";
  /** Which call is on the field, by name, as the browser says it. */
  const onFieldCall = useMemo(
    () => currentDefensiveCall(editor.document, defensiveCalls),
    [defensiveCalls, editor.document],
  );
  /**
   * Putting a call on the field. Only one defense can be on at a time, so
   * this replaces rather than adds, and says what it cost him.
   */
  const showShadow = () =>
    setPresentation((current) =>
      current.hideShadow ? { ...current, hideShadow: false } : current,
    );
  const applyCallPick = (callId: string): void => {
    const call = defensiveCalls.find(
      ({ formation }) => formation.id === callId,
    );
    if (!call) return;
    setOverlay(null);
    setPreviewFormationId(undefined);
    setSidebarPopover(null);
    if (sidebarFloats) setSidebarOpen(false);
    if (inspectorFloats && !phoneWorkspace) setInspectorOpen(false);
    // On an offensive play the call is the shadow: a hidden shadow he just
    // chose a look for comes back, or the pick would land unseen.
    if (editor.document.unit !== "defense") showShadow();
    setToast({
      name: call.formation.name,
      text: callAssignments
        ? "— alignment and assignments"
        : "— alignment only",
    });
    runPanelEdit(
      (document, createId) =>
        applyDefensiveCallCommand(document, call, createId, {
          withAssignments: callAssignments,
        }).command,
      { pick: { kind: "items", items: [] }, drawing: undefined },
    );
  };

  /**
   * Each concept, and what pressing it would do. A concept with nobody to
   * draw it on is no command at all, which is what greys the button offering
   * it — grey and inert from the same answer, as the Clear menu already does.
   */
  const conceptCommands = useMemo(
    () =>
      // Read off the men on the field rather than remembered, so a concept
      // becomes available the moment there is somebody to draw it on.
      stockConcepts.map((concept) => ({
        concept,
        on: conceptIsOn(editor.document, concept),
        ...applyConceptCommand(editor.document, concept, createStableId),
      })),
    [editor.document],
  );
  /**
   * Drawing or clearing a concept. Built from the live Play rather than from
   * the render that offered the button, which is the same reason the reorder
   * shortcut rebuilds its own command.
   */
  const runConcept = (key: string): void => {
    const concept = stockConcepts.find((value) => value.key === key);
    if (!concept) return;
    const { command, cleared, count } = queueBuiltEdit(
      (document, createId) => applyConceptCommand(document, concept, createId),
      (built) => built.command,
      { broadcast: true },
    );
    if (!command) return;
    setToast({
      name: concept.name,
      text: cleared ? "— routes cleared" : `— ${count} routes drawn`,
    });
    focusInteraction({
      pick: { kind: "items", items: [] },
      drawing: undefined,
    });
  };

  /**
   * The six calls the original puts on the whole line at once, and the
   * screen (ADR 0081), which gives the play side one job and the backside
   * another. As with the concepts, a call with no line to give it to is no
   * command at all, which is what greys the button.
   */
  const linemen = useMemo(() => linemenOf(editor.document), [editor.document]);
  const lineCallCommands = useMemo(
    () => [
      ...lineCallKeys.map((key) => {
        const preset = linePresetByKey(key)!;
        const playerIds = linemen.map((player) => player.id);
        return {
          key,
          name: preset.name.replace(/^Pass set (left|right)$/, (_, side) =>
            side === "left" ? "Set left" : "Set right",
          ),
          on: linePresetIsOn(editor.document, playerIds, key),
          command: applyLinePresetCommand(
            editor.document,
            playerIds,
            key,
            createStableId,
          ),
        };
      }),
      {
        key: SCREEN_LINE_CALL,
        name: "Screen",
        hint: "The play-side tackle and guard and the centre set, then release to block in front of the screen; the backside pair stay in and pass set. The screen side is the side the screen route goes.",
        on: screenLineIsOn(editor.document),
        command: applyScreenLineCommand(editor.document, createStableId),
      },
    ],
    [editor.document, linemen],
  );
  const runLineCall = (key: string): void => {
    // The selection is left where it was: picking the line would swap in
    // another panel and unmount the very buttons just pressed.
    runPanelEdit(
      (document, createId) =>
        key === SCREEN_LINE_CALL
          ? applyScreenLineCommand(document, createId)
          : applyLinePresetCommand(
              document,
              linemenOf(document).map((player) => player.id),
              key,
              createId,
            ),
      {},
    );
  };

  /**
   * A coverage put on the defense, changed, or taken off (ADR 0075). As with
   * a line call, the selection is left where it was.
   */
  const runCoverageCall = (key: string): void => {
    runPanelEdit(
      (document, createId) => applyCoverageCallCommand(document, key, createId),
      {},
    );
  };

  /**
   * The linebackers' call put on, changed, or taken off (ADR 0075, #190); the
   * zones the men sent leave are refilled as the edit settles.
   */
  const runLinebackerCall = (key: string): void => {
    runPanelEdit(
      (document, createId) =>
        applyLinebackerCallCommand(document, key, createId),
      {},
    );
  };

  /** What each of the defense's unit calls does when one is picked (ADR 0075). */
  const unitCallRunners: Partial<
    Record<PresetChoice["group"], (key: string) => void>
  > = {
    coverage: runCoverageCall,
    front: (key) => {
      runPanelEdit(
        (document, createId) => applyFrontCallCommand(document, key, createId),
        {},
      );
    },
    linebackers: runLinebackerCall,
  };

  /**
   * The three places the official can spot the ball. The whole Play travels
   * with it, defense included, so each is one transaction — and the one it is
   * already on is no command at all, which greys it.
   */
  const ballSpotCommands = useMemo(() => {
    const on = currentBallSpot(editor.document);
    return (["left", "middle", "right"] as const).map((spot) => ({
      spot,
      name:
        spot === "middle" ? "Middle" : spot === "left" ? "L hash" : "R hash",
      title: ballSpotNames[spot],
      on: on === spot,
      ...spotBallCommand(editor.document, spot),
    }));
  }, [editor.document]);
  /**
   * Spotting the ball is the Coach's whole gesture, the way picking a set is:
   * move it, then say what it cost him. Built from the live Play rather than
   * from the render that offered the button.
   */
  const spotTheBall = (spot: BallSpot): void => {
    const { command, tightened } = queueBuiltEdit(
      (document) => spotBallCommand(document, spot),
      (built) => built.command,
      { broadcast: true },
    );
    if (!command) return;
    setToast({
      name: ballSpotNames[spot],
      text: tightened ? "— boundary splits tightened to stay in bounds" : "",
    });
    focusInteraction({
      pick: { kind: "items", items: [] },
      drawing: undefined,
    });
  };
  const ballSpotActions = ballSpotCommands.map(({ command, ...spot }) => ({
    ...spot,
    available: command !== undefined,
  }));

  /** What a realignment would leave alone, said before he asks for one. */
  const formationHint = useMemo(() => {
    const offense = editor.document.players.filter(
      ({ unit }) => unit !== "defense",
    ).length;
    if (offense === 0) {
      return "There is no offense on the field yet, so this drops the formation in as it is.";
    }
    const defenders = editor.document.players.length - offense;
    const notes = editor.document.labels.length;
    const kept = [
      defenders > 0
        ? `${defenders} defender${defenders > 1 ? "s" : ""}`
        : undefined,
      notes > 0 ? `${notes} label${notes > 1 ? "s" : ""}` : undefined,
    ].filter(Boolean);
    return `Players move to the new alignment and every route stays attached to the man running it.${
      kept.length > 0 ? ` Your ${kept.join(" and ")} stay put.` : ""
    }`;
  }, [editor.document]);

  /**
   * Putting the men in a set is the Coach's whole gesture: apply it, follow
   * him onto the men it had to add, and say what happened where he is already
   * looking. One transaction, so one press of undo takes all of it back.
   */
  const applyFormationPick = (formationId: string): void => {
    const formation = allFormations.find(({ id }) => id === formationId);
    if (!formation) return;
    setOverlay(null);
    setPreviewFormationId(undefined);
    // The set was the errand; the drawer that reached it has done its job.
    setSidebarPopover(null);
    if (sidebarFloats) setSidebarOpen(false);
    if (inspectorFloats && !phoneWorkspace) setInspectorOpen(false);
    // On a defensive play the formation is the shadow (ADR 0053).
    if (editor.document.unit === "defense") showShadow();
    const { command, result } = queueBuiltEdit(
      (document, createId) =>
        applyFormationCommand(document, formation, createId),
      (built) => built.command,
      { broadcast: true },
    );
    const { plan } = result;
    const parts = [
      plan.movedCount > 0 ? `${plan.movedCount} moved` : undefined,
      plan.carriedPathCount > 0
        ? `${plan.carriedPathCount} ${plan.carriedPathCount === 1 ? "route" : "routes"} carried`
        : undefined,
      result.addedPlayerIds.length > 0
        ? `${result.addedPlayerIds.length} added`
        : undefined,
      plan.orphans.length > 0
        ? `${plan.orphans.length} left in place`
        : undefined,
    ].filter(Boolean);
    setToast({
      name: formation.name,
      text: parts.length > 0 ? `— ${parts.join(", ")}` : "— already aligned",
    });
    if (command) {
      focusInteraction({
        pick: {
          kind: "items",
          items: result.addedPlayerIds.map((id) => ({
            kind: "player" as const,
            id,
          })),
        },
        drawing: undefined,
      });
    }
  };

  /**
   * Putting each side of the ball back (ADR 0055): in the set or call the
   * Play remembers, or in base. As with the ball spots, a reset that would
   * move nobody is no command at all, which is what greys its button.
   */
  const alignmentResets = useMemo(() => {
    const option = (side: PlayerSideOfBall, target: AlignmentResetTarget) => {
      const { command, result } = resetAlignmentCommand(
        editor.document,
        side,
        target,
        allFormations,
        defensiveCalls,
      );
      return result
        ? { name: result.alignment.name, available: command !== undefined }
        : undefined;
    };
    const side = (name: PlayerSideOfBall): SideResets => {
      const chosen = option(name, "chosen");
      return {
        ...(chosen ? { chosen } : {}),
        base: option(name, "base") ?? {
          name: baseAlignment(name, defensiveCalls).name,
          available: false,
        },
      };
    };
    return { offense: side("offense"), defense: side("defense") };
  }, [allFormations, defensiveCalls, editor.document]);
  /**
   * The reset is the Coach's whole gesture, the way picking a set is: built
   * from the live Play, one transaction, and a word about what it did where
   * he is already looking.
   */
  const resetMen = (
    side: PlayerSideOfBall,
    target: AlignmentResetTarget,
  ): void => {
    const { unit } = editorStore.getSnapshot().document;
    const { command, result } = queueBuiltEdit(
      (document) =>
        resetAlignmentCommand(
          document,
          side,
          target,
          allFormations,
          defensiveCalls,
        ),
      (built) => built.command,
      { broadcast: true },
    );
    if (!command || !result) return;
    setOverlay(null);
    // Putting the shadow back is asking to see it.
    if (side !== unit) showShadow();
    const men = result.movedCount === 1 ? "1 man" : `${result.movedCount} men`;
    setToast({
      name: result.alignment.name,
      text:
        result.movedCount === 0
          ? "— already aligned"
          : target === "base"
            ? `— base, ${men} moved`
            : `— ${men} back in place`,
    });
    focusInteraction({
      pick: { kind: "items", items: [] },
      drawing: undefined,
    });
  };
  /**
   * Bringing forward and sending back are unavailable when the selection is
   * already as far as it goes — or is only Players, who draw above every line
   * whatever order they are stored in. Grey and inert come from one answer.
   */
  const reorderAction = (direction: 1 | -1): (() => void) | undefined => {
    if (!reorderSelectionCommand(editor.document, selection, direction))
      return undefined;
    return () => {
      void editorStore
        .applyEdit((document) =>
          reorderSelectionCommand(document, selection, direction),
        )
        .catch(() => undefined);
    };
  };

  const goToView = useCallback(
    (view: View): void => {
      // The Playbooks header has no name field, so a name still being typed
      // is kept before the field goes (it commits on blur in the editor).
      if (view === "Playbooks" || view === "Tips") {
        void editorStore.commitPlayName().catch(() => undefined);
      }
      setActiveView(view);
      setOpenMenu(null);
      setOverlay(null);
    },
    [editorStore],
  );
  /** Help's tutorials open Demo on the tour named (issue #65). */
  const openTour = useCallback(
    (tourId: DemoTour["id"]): void => {
      setDemoTourId(tourId);
      setDemoPlayName(demoTour(tourId).playName);
      goToView("Demo");
    },
    [goToView],
  );

  const openDemoInEditor = useCallback(
    (tour: DemoTour): void => {
      const current = editorStore.getSnapshot().document;
      const play = demoHandoffPlay(tour, {
        playbookId: current.playbookId,
      });
      void editorStore.adoptPlay(play).then(() => {
        setInteraction(idleFieldInteraction);
        goToView("Editor");
      });
    },
    [editorStore, goToView],
  );

  /**
   * The letter-landscape field sheet. Print preview's "Print this" and
   * Export → Print the field are the same print, as the original's
   * `exportPdf` is.
   */
  const printTheField = (): void => {
    const svg = fieldSvgRef.current;
    if (!svg) return;
    const play = editorStore.getSnapshot().document;
    openPrintField({
      playName: play.name,
      category: formatClassification(play),
      svgMarkup: svgMarkupForPrint(svg, {
        width: scene.viewport.width,
        height: scene.viewport.height,
      }),
    });
    setOpenMenu(null);
  };

  useEffect(() => {
    if (openMenu !== "export") return;
    let cancelled = false;
    const open = editorStore.getSnapshot().document;
    Promise.resolve()
      .then(() => runtime.repository.loadPlaybook(open.playbookId))
      .then((envelope) => {
        if (cancelled || !envelope) return;
        const plays = envelope.plays.map((play) =>
          play.id === open.id ? open : play,
        );
        setLibrary({
          plays: plays.some(({ id }) => id === open.id)
            ? plays
            : [open, ...plays],
          concepts: envelope.concepts,
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [editorStore, openMenu, runtime]);

  const libraryPlays = useMemo(
    () => library?.plays ?? [editor.document],
    [editor.document, library],
  );
  const libraryConcepts = useMemo(() => library?.concepts ?? [], [library]);
  const libraryRows = useMemo(
    () =>
      libraryOrder(libraryPlays, libraryConcepts).map(({ play }) => ({
        id: play.id,
        name: play.name,
      })),
    [libraryConcepts, libraryPlays],
  );
  // The original opens the picker with the first eight cells already filled.
  const effectiveWristbandPicks =
    wristbandPicks ?? libraryRows.slice(0, 8).map(({ id }) => id);
  const toggleWristbandPick = (playId: string): void => {
    setWristbandPicks((current) => {
      const picks = current ?? effectiveWristbandPicks;
      if (picks.includes(playId)) return picks.filter((id) => id !== playId);
      return picks.length < 8 ? [...picks, playId] : picks;
    });
  };

  /**
   * The coaching outputs — every Export entry past the field sheet. Each
   * renders the current revision through the editor's own renderer with the
   * inspector's page, type and layers as its base, never mutates the Play,
   * and reads only what is on this device, so it works offline.
   */
  const renderDiagram = createDiagramRenderer(presentation);
  const openConcept = (): Concept | undefined => {
    const conceptId =
      editorStore.getSnapshot().document.conceptSource?.conceptId;
    return conceptId === undefined
      ? undefined
      : libraryConcepts.find(({ id }) => id === conceptId);
  };
  const teaching = () => ({
    render: renderDiagram,
    formations: allFormations,
    ...(openConcept() === undefined ? {} : { concept: openConcept() }),
  });
  const libraryOptions = {
    render: renderDiagram,
    concepts: libraryConcepts,
    formations: allFormations,
  };
  const printOrSay = (html: string | undefined, name: string, text: string) => {
    if (!html) setToast({ name, text });
    else if (!openPrintWindow(html)) {
      // A blocked pop-up is said, and the way round it named (issue #69).
      setToast({
        name: "The browser blocked the print window",
        text: "— open Print & export to print from here",
      });
    }
    setOpenMenu(null);
  };
  const positionAction = (groupId: PositionGroupId) => () => {
    const play = editorStore.getSnapshot().document;
    printOrSay(
      positionViewHtml(play, groupId, teaching()),
      `No ${positionGroup(groupId).name.toLowerCase()} on the field`,
      "",
    );
  };
  const coachingOutputActions: ActionMap = {
    // A scrubbed frame exports as what is on screen — the still is the Play
    // at that moment, and the clock goes into the file name.
    exportPng: () => {
      const play = editorStore.getSnapshot().document;
      const frozen = showAnimation && !playback.playing;
      const svg = standaloneSvg(
        renderDiagram(play, frozen ? { atMs: sceneTimeMs } : {}),
      );
      const name = exportFileName(
        play.name,
        "png",
        frozen ? formatPlaybackClock(sceneTimeMs) : undefined,
      );
      void pngFromSvg(svg)
        .then((blob) => downloadBlob(name, blob))
        .catch(() => {
          setToast({ name: "Could not write the PNG", text: "" });
        });
      setOpenMenu(null);
    },
    exportSvg: () => {
      const play = editorStore.getSnapshot().document;
      downloadText(
        exportFileName(play.name, "svg"),
        standaloneSvg(renderDiagram(play)),
        "image/svg+xml",
      );
      setOpenMenu(null);
    },
    printInstall: () => {
      const play = editorStore.getSnapshot().document;
      printOrSay(installPageHtml(play, teaching()), "", "");
    },
    positionReceivers: positionAction("rec"),
    positionBacks: positionAction("backs"),
    positionLine: positionAction("line"),
    positionQb: positionAction("qb"),
    positionDefense: positionAction("def"),
    printQuiz: () => {
      const play = editorStore.getSnapshot().document;
      printOrSay(
        quizHtml(play, teaching()),
        "Nothing to quiz",
        "— draw some routes first",
      );
    },
    printSlide: () => {
      const play = editorStore.getSnapshot().document;
      printOrSay(slideHtml(play, teaching()), "", "");
    },
    printWristband: () => {
      const ordered = libraryOrder(libraryPlays, libraryConcepts).map(
        ({ play }) => play,
      );
      const picked = ordered.filter(({ id }) =>
        effectiveWristbandPicks.includes(id),
      );
      printOrSay(
        wristbandHtml(picked, libraryOptions),
        "Pick some plays first",
        "",
      );
    },
    printScout: () => {
      const play = editorStore.getSnapshot().document;
      printOrSay(
        scoutCardsHtml(scoutCardPlays(libraryPlays, play), libraryOptions),
        "",
        "",
      );
    },
    printCards: () => {
      const play = editorStore.getSnapshot().document;
      printOrSay(
        practiceCardsHtml(
          practiceCardPlays(libraryPlays, play),
          libraryOptions,
        ),
        "",
        "",
      );
    },
    printCallSheet: () => {
      printOrSay(
        callSheetHtml(libraryPlays, { concepts: libraryConcepts }),
        "",
        "",
      );
    },
    printPlaybook: () => {
      // The book prints under its own name, in its install order once the
      // Coach sets one (issue #166) and until then in the order its page
      // reads (issue #156).
      const order = bookDefaultOrder(
        playbook.browserState,
        playbook.snapshot.playbook,
      );
      printOrSay(
        playbookHtml(
          bookPlaysInOrder(
            libraryPlays,
            order,
            playbook.snapshot.members,
            libraryConcepts,
            playbook.snapshot.playbook.playOrder,
          ),
          {
            ...libraryOptions,
            year: new Date().getFullYear(),
            title: playbook.snapshot.playbook.name,
            order,
          },
        ),
        "The library is empty",
        "— save a play first",
      );
    },
  };

  /**
   * What production can run today. A command the editor cannot yet perform is
   * deliberately absent so the menus show it as unavailable rather than
   * accepting a click and doing nothing.
   */
  /**
   * A blank Play of one unit, drawn in the editor wherever it was asked for.
   * The unit is settled here for good (ADR 0053); the shadow of the other
   * side starts shown so the first call or formation he picks is seen.
   * Once the blank Play is in, the browser for its unit opens on it — the
   * set comes first on almost every play — and closing it leaves the field
   * blank to draw on (ADR 0077).
   */
  const startPlay = (unit: PlayUnit) => {
    if (interactionRef.current.drawing) {
      dispatchFieldRef.current({ type: "escape" });
    }
    void playbook.newPlay(unit).then(() =>
      // Anything he opened meanwhile is left as it is.
      setOverlay(
        (current) =>
          current ?? (unit === "defense" ? "defenses" : "formations"),
      ),
    );
    setPresentation((current) =>
      current.hideShadow ? { ...current, hideShadow: false } : current,
    );
    setOpenMenu(null);
    goToView("Editor");
  };

  /**
   * The other unit's shadow on or off the field (ADR 0053). One toggle serves
   * the rail button, the H key, the palette and the Layers list; it changes
   * how the Play is shown, never what the Play is.
   */
  const toggleShadow = () =>
    setPresentation((current) => ({
      ...current,
      hideShadow: shadowShown(current),
    }));
  const startVariation = () => {
    askToType("variation-name");
    playbook.startVariation();
    if (nextFrame) {
      // The new shell names a Variation in the sidebar's Library popover, so
      // "Duplicate this Play" and "Save as variant" open it (W-000016).
      setSidebarOpen(true);
      setSidebarPopover("library");
    }
  };
  const actions: ActionMap = {
    toolSelect: () => selectTool("select"),
    toolHand: () => selectTool("pan"),
    toolText: () => selectTool("text"),
    drawRoute: () => startDrawingFromSelection("route"),
    drawMotion: () => startDrawingFromSelection("motion"),
    drawBlock: () => startDrawingFromSelection("block"),
    drawZone: () => startDrawingFromSelection("zone"),
    freeDraw: () => setFreeDrawing(!freeDraw),
    focus: () => setPanels(false),
    showPanels: () => setPanels(true),
    toggleInspector: () => setInspectorOpen((shown) => !shown),
    toggleRail: () => setRailOpen((shown) => !shown),
    toggleSidebar: () => setSidebarOpen((shown) => !shown),
    account: () => {
      setOpenMenu(null);
      setSettingsTab("account");
      setOverlay("settings");
    },
    toggleZones: () => setZonesHidden((hidden) => !hidden),
    toggleShadow,
    settings: () => {
      setOpenMenu(null);
      setOverlay("settings");
    },
    // Reflects what the Coach has picked, or the whole Play when he has
    // picked nothing — the same call either way.
    mirror: () => {
      dispatchFieldRef.current({ type: "mirror" });
      setOpenMenu(null);
    },
    present: () => goToView("Present"),
    print: () => {
      setOutputSpec(defaultOutputSpec(presentation));
      goToView("Print");
    },
    output: () => {
      setOutputSpec(defaultOutputSpec(presentation));
      goToView("Print");
    },
    ...Object.fromEntries(
      outputPresets.map((preset) => [
        `preset:${preset.id}`,
        () => {
          setOutputSpec({
            ...defaultOutputSpec(
              presentation,
              preset.format,
              preset.sourceKind === "book"
                ? { kind: "book" }
                : preset.sourceKind === "plan"
                  ? { kind: "plan", planId: "", copy: "revision" }
                  : preset.sourceKind === "selection"
                    ? { kind: "selection", playIds: [editor.document.id] }
                    : { kind: "current" },
            ),
            options: {
              ...defaultOutputSpec(presentation).options,
              detail: preset.detail,
              mono: preset.mono,
            },
          });
          goToView("Print");
        },
      ]),
    ),
    printField: printTheField,
    printProgression: () => {
      const play = editorStore.getSnapshot().document;
      openProgressionStrip(play, (atMs) =>
        renderToStaticMarkup(
          createElement(FieldDiagram, {
            scene: buildSvgRenderScene(
              buildRenderScene(play, { atMs, playing: true }),
            ),
          }),
        ),
      );
      setOpenMenu(null);
    },
    exportFrames: () => {
      const play = editorStore.getSnapshot().document;
      void downloadFrameSequence(play, (atMs) =>
        renderToStaticMarkup(
          createElement(FieldDiagram, {
            scene: buildSvgRenderScene(
              buildRenderScene(play, { atMs, playing: true }),
            ),
          }),
        ),
      );
      setOpenMenu(null);
    },
    shortcuts: () => setOverlay("shortcuts"),
    palette: () => {
      askToType("command-palette");
      setOpenMenu(null);
      setOverlay("palette");
    },
    gamePlans: () => {
      openBookPage("plans");
      goToView("Playbooks");
    },
    editor: () => goToView("Editor"),
    playbooks: () => {
      openBookPage("plays");
      goToView("Playbooks");
    },
    demo: () => openTour("tools"),
    ...Object.fromEntries(
      demoTours.map((tour) => [`demo:${tour.id}`, () => openTour(tour.id)]),
    ),
    saveAsVariant: () => {
      startVariation();
      setOpenMenu(null);
    },
    newVariation: () => {
      startVariation();
      setOpenMenu(null);
    },
    newOffensivePlay: () => startPlay("offense"),
    newDefensivePlay: () => startPlay("defense"),
    clearRoutesOffense: clearAction("offensive-lines"),
    clearRoutesDefense: clearAction("defensive-lines"),
    clearAllLines: clearAction("lines"),
    clearPlayers: clearAction("players"),
    clearOffense: clearAction("offense"),
    clearDefense: clearAction("defense"),
    clearText: clearAction("text"),
    clearField: clearAction("field"),
    duplicate: () => dispatchFieldRef.current({ type: "duplicate" }),
    deleteSelection: () => dispatchFieldRef.current({ type: "delete" }),
    bringForward: reorderAction(1),
    sendBackward: reorderAction(-1),
    toggleSnapping: () => setSnapEnabled((enabled) => !enabled),
    flipStrength: () => {
      void editorStore
        .applyEdit((document) => flipStrengthCommand(document))
        .catch(() => undefined);
    },
    alignDepth: alignAction("depth"),
    alignSplits: alignAction("splits"),
    // A reset that would move nobody is unavailable, as its button is grey.
    ...(alignmentResets.offense.chosen?.available
      ? { resetOffense: () => resetMen("offense", "chosen") }
      : {}),
    ...(alignmentResets.offense.base.available
      ? { resetOffenseBase: () => resetMen("offense", "base") }
      : {}),
    ...(alignmentResets.defense.chosen?.available
      ? { resetDefense: () => resetMen("defense", "chosen") }
      : {}),
    ...(alignmentResets.defense.base.available
      ? { resetDefenseBase: () => resetMen("defense", "base") }
      : {}),
    group: groupAction,
    ungroup: ungroupAction,
    reverseRoute: reverseAction,
    addDepthLabel: depthLabelAction,
    fitField: () => setCamera(fitCamera(EDITOR_FRAME)),
    fitToSelection: showSelection,
    zoomToSelection: showSelection,
    centerBall: showTheBall,
    ballLeft: () => spotTheBall("left"),
    ballMiddle: () => spotTheBall("middle"),
    ballRight: () => spotTheBall("right"),
    formations: () => {
      setOpenMenu(null);
      setOverlay("formations");
    },
    defenses: () => {
      setOpenMenu(null);
      setOverlay("defenses");
    },
    ...Object.fromEntries(
      stockDefensiveCalls.map((call) => [
        `defense:${call.formation.id}`,
        () => applyCallPick(call.formation.id),
      ]),
    ),
    ...Object.fromEntries(
      stockFormations.map((formation) => [
        `formation:${formation.id}`,
        () => applyFormationPick(formation.id),
      ]),
    ),
    ...Object.fromEntries(
      coachSets.map((formation) => [
        `formation:${formation.id}`,
        () => applyFormationPick(formation.id),
      ]),
    ),
    [`open:${editor.document.id}`]: () => undefined,
    ...Object.fromEntries(
      playbook.snapshot.members.map((member) => [
        `open:${member.playId}`,
        () => {
          if (interactionRef.current.drawing) {
            dispatchFieldRef.current({ type: "escape" });
          }
          void playbook.loadPlay(member.playId);
          setOverlay(null);
          setOpenMenu(null);
        },
      ]),
    ),
    ...coachingOutputActions,
  };

  useEffect(() => {
    const element = fieldSvgRef.current;
    if (!element || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry?.contentRect.width;
      if (width && width > 0) setFieldWidthPx(width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (typeof globalThis.matchMedia !== "function") return;
    const query = globalThis.matchMedia("(max-width: 1023px)");
    const read = () => {
      const was = compactRef.current;
      compactRef.current = query.matches;
      setCompact(query.matches);
      if (query.matches && !was) {
        setInspectorOpen(false);
        setSidebarOpen(false);
      }
    };
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  // Watched rather than read once, because a phone turned on its side is a
  // different screen and the Coach turns it over without reloading anything.
  useEffect(() => {
    if (typeof globalThis.matchMedia !== "function") return;
    const query = globalThis.matchMedia(editorScreenQuery);
    const read = () => {
      const tooSmall = !query.matches;
      setPhoneWorkspace(tooSmall);
      // Whatever corner of the field he had been working in on a bigger
      // screen, a phone shows the Play whole to begin with. He can still go
      // in for a closer look; he should not have to come back out first.
      if (tooSmall) {
        setCamera(fitCamera(EDITOR_FRAME));
        setSidebarOpen(false);
      }
    };
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  // On a phone the Playbooks pages scroll the document, so the browser can
  // fold its toolbar away. Each page opens at its top rather
  // than at the last page's depth; laid out before the Plays list restores
  // its own place.
  useLayoutEffect(() => {
    if (globalThis.scrollY > 0) globalThis.scrollTo(0, 0);
  }, [activeView, bookOpen, bookTab, playbooksPage]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    playbackRef.current = playback;
  }, [playback]);

  useEffect(() => {
    togglePlayRef.current = togglePlay;
  });

  useEffect(() => {
    if (!playback.playing) return;
    let frame = 0;
    const loop = (now: number) => {
      const next = tickPlayback(playbackRef.current, now, {
        startMs: animationPlan.startMs,
        endMs: animationPlan.endMs,
      });
      playbackRef.current = next;
      paintPlaybackFrame(next);
      if (!next.playing) {
        setSceneAnchorMs(null);
        setPlayback(next);
        return;
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
    // paintPlaybackFrame reads live refs; the loop is owned by playing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playback.playing, animationPlan.startMs, animationPlan.endMs]);

  // Held by the keyboard listener, and stable, since everything it needs it
  // reads live rather than closing over.
  const showSelectionOnKey = useCallback(() => {
    const document = editorStore.getSnapshot().document;
    const bounds = selectionFrameBounds(
      document,
      pickedItems(interactionRef.current.pick),
      createSvgProjection(document.fieldProfile),
    );
    setCamera(
      bounds ? cameraForBounds(bounds, EDITOR_FRAME) : fitCamera(EDITOR_FRAME),
    );
  }, [editorStore]);

  useEffect(() => {
    /*
     * Mid-route, Enter ends the route even when the Draw button that started
     * it still holds focus. The new shell's buttons press on keyup, after the
     * window's keydown has finished the line, so that press would start the
     * line over. Taking the key before it reaches the button stops both.
     * Only on the editor with nothing open over it: Enter in Present, a
     * dialog or a menu belongs to what is there.
     */
    const onEnterWhileDrawing = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || !drawingRef.current) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (
        activeView !== "Editor" ||
        overlay !== null ||
        openMenu !== null ||
        contextMenu !== undefined
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "")
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      dispatchFieldRef.current({ type: "finish-drawing" });
    };
    globalThis.addEventListener("keydown", onEnterWhileDrawing, true);
    return () =>
      globalThis.removeEventListener("keydown", onEnterWhileDrawing, true);
  }, [activeView, overlay, openMenu, contextMenu]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      /*
       * A control the Coach has tabbed to activates on Enter and on Space,
       * and those are the two keys the field also wants. The control wins,
       * except where the field is plainly the thing being aimed at:
       * swallowing them here left every button in the app dead to anyone
       * working without a pointer.
       */
      const activating =
        target?.closest?.(
          "button, a[href], summary, [role='button'], [role='menuitem'], [role='option']",
        ) != null;
      const meta = event.metaKey || event.ctrlKey;
      const key = event.key.toLowerCase();

      if (!typing && activeView === "Demo") {
        // Arrows and space belong to the tour; editor shortcuts stay off.
        return;
      }
      if (activeView === "Playbooks" || activeView === "Tips") {
        // The destinations carry their own keys; the field's shortcuts would
        // draw on a Play nobody is looking at. Escape comes back to it, and
        // the palette still opens.
        if (event.key === "Escape") {
          if (overlay !== null || openMenu !== null) {
            setOverlay(null);
            setOpenMenu(null);
          } else if (!typing) {
            event.preventDefault();
            goToView("Editor");
          }
          return;
        }
        if (meta && key === "k") {
          event.preventDefault();
          if (overlay !== "palette") askToType("command-palette");
          setOverlay((current) => (current === "palette" ? null : "palette"));
        }
        return;
      }
      if (!typing && (activeView === "Present" || activeView === "Print")) {
        if (event.key === "Escape") {
          event.preventDefault();
          goToView("Editor");
          return;
        }
        if (activeView === "Present") {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            playbook.stepFamily(event.key === "ArrowRight" ? 1 : -1);
            return;
          }
          if (event.key === " " && !activating) {
            event.preventDefault();
            togglePlayRef.current();
            return;
          }
        }
        return;
      }

      if (event.key === "Escape") {
        if (contextMenu) {
          setContextMenu(undefined);
          return;
        }
        // A man being picked on the field is put down first, while the
        // defender he was picked for is still the one selected.
        const picking = coverPickRef.current;
        if (picking !== undefined) {
          coverPickRef.current = undefined;
          setCoverPickState(undefined);
          const selection = pickedItems(interactionRef.current.pick);
          if (selection.length === 1 && selection[0]?.id === picking) return;
        }
        if (overlay !== null || openMenu !== null) {
          setOverlay(null);
          setOpenMenu(null);
          return;
        }
        // With no chrome to close, Escape cancels the gesture or clears the
        // selection, the way the original stepped outward.
        if (!typing) dispatchFieldRef.current({ type: "escape" });
        return;
      }
      if (meta && (key === "0" || key === "2")) {
        event.preventDefault();
        if (key === "0") setCamera(fitCamera(EDITOR_FRAME));
        else showSelectionOnKey();
        return;
      }
      if (meta && (key === "=" || key === "+" || key === "-")) {
        event.preventDefault();
        setCamera((current) =>
          zoomCamera(current, key === "-" ? 1.25 : 1 / 1.25, EDITOR_FRAME),
        );
        return;
      }
      if (meta && event.shiftKey && (key === "f" || key === "d")) {
        event.preventDefault();
        setOpenMenu(null);
        setOverlay(key === "f" ? "formations" : "defenses");
        return;
      }
      if (meta && key === "k") {
        event.preventDefault();
        askToType("command-palette");
        setOpenMenu(null);
        setOverlay("palette");
        return;
      }
      if (hasChrome && meta && !event.shiftKey && event.code === "Period") {
        // ⌘. turns Focus mode on and off in the new shell (board 26).
        event.preventDefault();
        const show = focusedRef.current;
        setRailOpen(show);
        setInspectorOpen(show);
        setSidebarOpen(show);
        return;
      }
      if (hasChrome && meta && key === ",") {
        // ⌘, opens Settings, as the app menu says (board 25).
        event.preventDefault();
        setOpenMenu(null);
        setOverlay("settings");
        return;
      }
      if (meta && key === "s") {
        event.preventDefault();
        setOverlay(null);
        setOpenMenu((current) => (current === "versions" ? null : "versions"));
        return;
      }
      if (meta && key === "z" && !typing) {
        // The shortcut panel has always listed these; until now only the
        // header buttons ran them. Left to the browser inside a text field,
        // where undo means the words rather than the Play.
        event.preventDefault();
        void (event.shiftKey ? editorStore.redo() : editorStore.undo()).catch(
          () => undefined,
        );
        return;
      }
      if (meta && key === "a" && !typing) {
        event.preventDefault();
        dispatchFieldRef.current({ type: "select-all" });
        return;
      }
      if (meta && !typing && key === "g") {
        event.preventDefault();
        const selection = pickedItems(interactionRef.current.pick);
        const ungroup = event.shiftKey;
        void editorStore
          .applyEdit((document) =>
            ungroup
              ? ungroupSelectionCommand(document, selection)
              : groupSelectionCommand(document, selection, createStableId),
          )
          .catch(() => undefined);
        return;
      }
      if (meta && !typing && (key === "]" || key === "[")) {
        event.preventDefault();
        // Built when this save runs, not from the document the key found.
        // The menu's reorder may still be in the queue, and a command
        // captured now would paint that older order back over it.
        const direction = key === "]" ? 1 : -1;
        const selection = pickedItems(interactionRef.current.pick);
        void editorStore
          .applyEdit((document) =>
            reorderSelectionCommand(document, selection, direction),
          )
          .catch(() => undefined);
        return;
      }
      if (meta && !typing && (key === "c" || key === "v" || key === "d")) {
        event.preventDefault();
        dispatchFieldRef.current({
          type: key === "c" ? "copy" : key === "v" ? "paste" : "duplicate",
        });
        return;
      }
      if (event.key === "?" && !typing) {
        event.preventDefault();
        setOverlay("shortcuts");
        return;
      }
      if (
        event.altKey &&
        !meta &&
        !typing &&
        (event.code === "Digit1" ||
          event.code === "Digit2" ||
          event.code === "Digit3")
      ) {
        // ⌥1, ⌥2 and ⌥3 fold the inspector, the tools and the sidebar, as
        // their titles say.
        event.preventDefault();
        if (event.code === "Digit1") setInspectorOpen((shown) => !shown);
        else if (event.code === "Digit2") setRailOpen((shown) => !shown);
        else setSidebarOpen((shown) => !shown);
        return;
      }
      if (
        hasChrome &&
        event.shiftKey &&
        event.code === "Period" &&
        !meta &&
        !event.altKey &&
        !typing
      ) {
        // ⇧. folds the new shell's sidebar to the rail and back (#280).
        event.preventDefault();
        setSidebarOpen((shown) => !shown);
        return;
      }
      if (typing || meta || event.altKey) return;
      if (event.key === " " && !activating) {
        // Held space turns a drag into a pan. A tap with no drag plays and
        // pauses, matching the original.
        event.preventDefault();
        spaceHeldRef.current = true;
        spacePannedRef.current = false;
        return;
      }
      if (event.key === "Enter" && !activating) {
        // Enter ends the route being drawn. Mid-route on the editor the
        // capture handler above takes it first, even from a focused button,
        // so Enter in a dialog or a menu goes to its control.
        event.preventDefault();
        dispatchFieldRef.current({ type: "finish-drawing" });
        return;
      }
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        dispatchFieldRef.current({ type: "delete" });
        return;
      }
      if (drawingRef.current && /^[0-9.]$/.test(event.key)) {
        // Digits typed mid-route set the next break's exact depth, so they
        // must never also pick a tool.
        event.preventDefault();
        dispatchFieldRef.current({ type: "depth-digit", digit: event.key });
        return;
      }
      const nudges: Record<string, readonly [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, 1],
        ArrowDown: [0, -1],
      };
      const nudge = nudges[event.key];
      if (nudge) {
        event.preventDefault();
        // Half a yard per press; Shift refines to a tenth (ADR 0016's
        // keyboard alternative to dragging — the original had no nudge).
        const step = event.shiftKey ? 0.1 : 0.5;
        dispatchFieldRef.current({
          type: "nudge",
          lateralYards: nudge[0] * step,
          depthYards: nudge[1] * step,
        });
        return;
      }
      if (event.shiftKey) return;
      if (key === "t") {
        selectToolRef.current("text");
        return;
      }
      if (key === "v") {
        selectToolRef.current("select");
        return;
      }
      const drawKind = drawKindForKey(key);
      if (drawKind) {
        // A line by key starts from the one man picked out, as the Draw
        // buttons in his inspector do (ADR 0052); with nobody picked, or
        // several, the key has nobody to start from.
        startDrawingFromSelectionRef.current(drawKind);
        return;
      }
      if (key === "s") setSnapEnabled((enabled) => !enabled);
      if (key === "h") {
        // H takes the other unit's shadow off the field and puts it back;
        // the sidebar's Shadow row does the same (ADR 0053).
        setPresentation((current) => ({
          ...current,
          hideShadow: shadowShown(current),
        }));
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " ") return;
      spaceHeldRef.current = false;
      // Present plays on keydown — there is no space-to-pan there. Doing it
      // again here would start and stop in the same tap.
      if (
        activeView === "Editor" &&
        !spacePannedRef.current &&
        animationPlan.items.length > 0
      ) {
        togglePlayRef.current();
      }
      spacePannedRef.current = false;
    };
    globalThis.addEventListener("keydown", onKeyDown);
    globalThis.addEventListener("keyup", onKeyUp);
    return () => {
      globalThis.removeEventListener("keydown", onKeyDown);
      globalThis.removeEventListener("keyup", onKeyUp);
    };
  }, [
    activeView,
    animationPlan.items.length,
    contextMenu,
    editorStore,
    goToView,
    hasChrome,
    openMenu,
    overlay,
    playbook,
    showSelectionOnKey,
  ]);

  // A drawer or sheet over the field goes away on a press past it: the field,
  // the tools, the top bar. While the sidebar's drawer is out, every press
  // lands on that drawer or its scrim, and neither is past this one.
  useDismissOnPressOutside(
    inspectorFloats &&
      !sidebarOpen &&
      (phoneWorkspace ? sheetSnap !== "peek" : inspectorOpen),
    [inspectorRef, quickTrayRef],
    () => {
      // A phone's sheet never leaves: it goes back to its peek.
      if (phoneWorkspace) setSheetSnap("peek");
      else setInspectorOpen(false);
    },
  );

  useEffect(() => {
    let cancelled = false;
    void runtime.library.loadChrome().then((state) => {
      if (cancelled) return;
      chromeRef.current = state;
      setChrome(state);
      // A drawer starts closed so the field has the width; the stub, ⌥1
      // and Layers bring it out.
      setInspectorOpen(state.inspectorOpen && !compactRef.current);
      setRailOpen(state.railOpen);
      setSidebarOpen((state.sidebarOpen ?? true) && !compactRef.current);
      setFreeDraw(state.freeDraw === true);
      chromeLoadedRef.current = true;
    });
    void runtime.library.loadOutputPresets().then((presets) => {
      if (!cancelled) setOutputPresets(presets);
    });
    return () => {
      cancelled = true;
    };
  }, [runtime.library]);
  const rememberChrome = useCallback(
    (patch: Partial<ChromeState>) => {
      const next = { ...chromeRef.current, ...patch };
      chromeRef.current = next;
      setChrome(next);
      void runtime.library.saveChrome(next).catch(() => undefined);
    },
    [runtime.library],
  );
  useEffect(() => {
    if (!chromeLoadedRef.current) return;
    const current = chromeRef.current;
    if (
      current.inspectorOpen === inspectorOpen &&
      current.railOpen === railOpen &&
      (current.sidebarOpen ?? true) === sidebarOpen
    ) {
      return;
    }
    rememberChrome({ inspectorOpen, railOpen, sidebarOpen });
  }, [inspectorOpen, railOpen, sidebarOpen, rememberChrome]);
  const toggleDisclosure = (id: string) =>
    rememberChrome({
      open: { ...chromeRef.current.open, [id]: !chromeRef.current.open[id] },
    });
  /**
   * Free draw on or off — for the next line, and for the one in hand, which
   * keeps the breaks it already has. The inspector's switch, the bar over
   * the field and the palette are the same switch.
   */
  const setFreeDrawing = (enabled: boolean): void => {
    setFreeDraw(enabled);
    rememberChrome({ freeDraw: enabled });
    dispatchField({
      type: "set-drawing-mode",
      mode: enabled ? "free" : "breaks",
    });
  };

  /**
   * Concepts and line calls as one searchable catalogue (issue #64). The
   * buttons the original spread across the idle panel are the same calls;
   * they now sit one intentional action away, starred and recent ones first.
   */
  const offensePresetChoices: readonly PresetChoice[] = [
    ...conceptCommands.map(({ concept, on, command }) => ({
      key: `concept:${concept.key}`,
      name: concept.name,
      group: "concept" as const,
      hint: concept.hint,
      on,
      available: command !== undefined,
    })),
    ...lineCallCommands.map(({ key, name, on, command, ...rest }) => ({
      key: `line:${key}`,
      name,
      group: "line" as const,
      ...("hint" in rest ? { hint: rest.hint } : {}),
      on,
      available: command !== undefined,
    })),
  ];
  // A defensive play is offered its unit calls instead (ADR 0075): a
  // coverage can be put on whenever someone is there to drop into it.
  const dropping = useMemo(
    () =>
      editor.document.unit === "defense" &&
      coverageMenOf(editor.document).length > 0,
    [editor.document],
  );
  // The linebackers' calls (#190): each one there is a backer for. Base and
  // Fire need any backer; Mike, Will, Sam and Spy the man they name.
  const linebackerCallOptions = useMemo((): readonly PresetChoice[] => {
    const document = editor.document;
    if (document.unit !== "defense") return [];
    const backers = linebackerMenOf(document).length > 0;
    return linebackerCalls.map(({ key, name, hint }) => ({
      key: `linebackers:${key}`,
      name,
      group: "linebackers" as const,
      hint,
      on: document.unitCalls?.linebackers === key,
      available:
        key === "base" || key === "fire"
          ? backers
          : linebackerJobsOf(document, key).size > 0,
    }));
  }, [editor.document]);
  const coverageOn = editor.document.unitCalls?.coverage;
  // A front call can be put on whenever there is a front to give it to.
  const lined = useMemo(
    () =>
      editor.document.unit === "defense" &&
      frontMenOf(editor.document).length > 0,
    [editor.document],
  );
  const frontOn = editor.document.unitCalls?.front;
  const coverageChoices: readonly PresetChoice[] = coverageCalls.map(
    ({ key, name, hint }) => ({
      key: `coverage:${key}`,
      name,
      group: "coverage" as const,
      hint,
      on: coverageOn === key,
      available: dropping,
    }),
  );
  // The front's call (#189) and the linebackers' (#190) join the coverage
  // here, each as its own catalogue.
  const frontChoices: readonly PresetChoice[] = frontCalls.map(
    ({ key, name, hint }) => ({
      key: `front:${key}`,
      name,
      group: "front" as const,
      hint,
      on: frontOn === key,
      available: lined,
    }),
  );
  const linebackerChoices: readonly PresetChoice[] = linebackerCallOptions;
  const presetChoices: readonly PresetChoice[] =
    editor.document.unit === "defense"
      ? [...coverageChoices, ...frontChoices, ...linebackerChoices]
      : offensePresetChoices;
  const unitCallRows: readonly UnitCallRow[] = DEFENSIVE_UNIT_ROWS.filter(
    ({ group }) => presetChoices.some((choice) => choice.group === group),
  ).map((row) => {
    const mine = presetChoices.filter(({ group }) => group === row.group);
    const current = mine.find(({ on }) => on)?.name;
    return {
      ...row,
      ...(current === undefined ? {} : { current }),
      disabled: !mine.some(({ available }) => available),
    };
  });
  const openZones = useMemo(
    () => openZonesOf(editor.document),
    [editor.document],
  );
  const currentConcept = conceptCommands.find(({ on }) => on)?.concept.name;
  const currentLineCall = lineCallCommands.find(({ on }) => on)?.name;
  const openPresets = (group: PresetChoice["group"]) => {
    setPresetGroup(group);
    setOverlay("presets");
  };
  const pickPreset = (choice: PresetChoice) => {
    const key = choice.key.slice(choice.group.length + 1);
    putInspectorAway();
    if (choice.group === "concept") runConcept(key);
    else if (choice.group === "line") runLineCall(key);
    else unitCallRunners[choice.group]?.(key);
    rememberChrome({
      recentPresets: [
        choice.key,
        ...chromeRef.current.recentPresets.filter((id) => id !== choice.key),
      ].slice(0, 6),
    });
  };
  const togglePresetFavorite = (key: string) =>
    rememberChrome({
      favoritePresets: chromeRef.current.favoritePresets.includes(key)
        ? chromeRef.current.favoritePresets.filter((id) => id !== key)
        : [...chromeRef.current.favoritePresets, key],
    });
  const shadowOnField = shadowShown(presentation);
  // The offense's line at rest, for the status bar (ADR 0073). A defensive
  // play whose shadow is hidden has no offense on the field to count.
  const lineCount =
    editor.document.unit !== "defense" || shadowOnField
      ? scrimmageLine(editor.document.players)
      : undefined;
  const lineStatus = lineStatusWords(lineCount);
  // The fewest moves that make an illegal set legal, offered in the call
  // itself (ADR 0084); undefined when the set is legal or has no clean fix.
  const lineFix = ((): { summary: string; apply: () => void } | undefined => {
    if (!lineCount || lineCount.legal) return undefined;
    const fix = formationFix(editor.document);
    if (!fix) return undefined;
    return {
      summary: fix.summary,
      apply: () => {
        // Said for the fix that landed, if any did.
        let landed: ReturnType<typeof formationFix>;
        void editorStore
          .applyEdit((document) => {
            landed = formationFix(document);
            return landed?.command;
          })
          .then(() => {
            if (landed) {
              setToast({
                name: "Formation fixed",
                text: `— ${landed.summary}`,
              });
            }
          })
          .catch(() => undefined);
      },
    };
  })();
  // The shadow is not a layer here: its one home is the sidebar's Shadow row
  // (ADR 0088).
  const fieldLayers: readonly FieldLayerToggle[] = fieldLayerCatalog.map(
    (layer) => ({
      id: layer.id,
      name: layer.name,
      on: presentation.layers[layer.id],
    }),
  );
  const toggleFieldLayer = (id: string) => {
    setPresentation((current) => ({
      ...current,
      layers: {
        ...current.layers,
        [id]: !current.layers[id as FieldLayerId],
      },
    }));
  };
  const librarySummary = playbook.conceptName
    ? `${playbook.conceptName} · ${playbook.familySize} ${playbook.familySize === 1 ? "version" : "versions"}`
    : `${playbook.snapshot.members.length} ${playbook.snapshot.members.length === 1 ? "play" : "plays"}`;
  /** A new Field Profile is Playbook-wide, so it is made under Playbook settings. */
  const createFieldProfile = (profile: FieldProfile, asDefault: boolean) => {
    const playbookRecord = playbook.snapshot.playbook;
    const fieldProfiles = [
      ...playbookRecord.fieldProfiles.filter(({ id }) => id !== profile.id),
      profile,
    ];
    void runtime.library
      .savePlaybook({
        ...playbookRecord,
        fieldProfiles,
        defaultFieldProfileId: asDefault
          ? profile.id
          : playbookRecord.defaultFieldProfileId,
        updatedAtMs: Date.now(),
      })
      .then(() => playbook.refresh());
    void editorStore
      .applyCommand({
        kind: "set-field-profile",
        fieldProfile: profile,
      })
      .catch(() => undefined);
  };
  /**
   * The Field profile section moved off the rail into Settings — the markings
   * the Play is on, with the stale-profile / stale-formation offers the Coach
   * gets to bring the diagram onto the latest revision.
   */
  const settingsFieldProfile = (
    <SettingsCard
      hint="High school, college and NFL hashes. Changing the profile never moves a man or a route."
      title="Hash marks"
    >
      <FieldProfileSection
        formations={allFormations}
        onApplyProfile={(profile) => {
          void editorStore
            .applyCommand({
              kind: "set-field-profile",
              fieldProfile: profile,
            })
            .catch(() => undefined);
        }}
        onReapplyFormation={(formation) => applyFormationPick(formation.id)}
        play={editor.document}
        playbook={playbook.snapshot.playbook}
      />
    </SettingsCard>
  );
  /**
   * Playbook settings keeps the new-profile form — a profile is Playbook-wide
   * — and the pointer to where Play types are managed from.
   */
  /**
   * Coverage defaults are Playbook-wide too (ADR 0061): saved on the
   * Playbook, and the calls are stood at them from the next one put on.
   */
  const saveCoverageDepths = (depths: CoverageDepths) => {
    const next: Playbook = {
      ...playbook.snapshot.playbook,
      coverageDepths: depths,
      updatedAtMs: Date.now(),
    };
    // Nothing set is the calls as drawn, which is no setting at all.
    if (depths.cornerYards === undefined && depths.safetyYards === undefined) {
      delete next.coverageDepths;
    }
    void runtime.library.savePlaybook(next).then(() => playbook.refresh());
  };
  const settingsPlaybookSettings = (
    <>
      <SettingsCard
        hint="Keep the current play's hash marks as a profile any play in this playbook can use."
        title="Field profiles"
      >
        <NewProfileForm
          current={editor.document.fieldProfile}
          onCreate={createFieldProfile}
        />
      </SettingsCard>
      <CoverageDepthsSection
        depths={coverageDepths}
        onChange={saveCoverageDepths}
      />
      <SettingsCard
        hint="Add and rename play types from the Unit · Type pill in the header, above the field."
        title="Play types"
      />
    </>
  );

  /**
   * The Coach's own Type goes into the Playbook beside the built-ins, then
   * the library reloads so every card, chip and pill sees it at once.
   */
  const addPlayType = async (
    name: string,
    unit: PlayDocument["unit"],
  ): Promise<AddPlayTypeOutcome> => {
    const result = addCoachPlayType(playbook.snapshot.playbook, { name, unit });
    if (!result.ok) return result;
    await runtime.library.savePlaybook(result.playbook);
    await playbook.refresh();
    return { ok: true, playType: result.playType };
  };
  const applyClassification = (
    build: (document: PlayDocument) => PlayCommand | undefined,
  ) => {
    void editorStore
      .applyEdit(build)
      .then(() => playbook.refresh())
      .catch(() => undefined);
  };
  /** The new shell's Play type row in the sidebar, which opens today's panel. */
  const playTypeRow: SidebarRowSpec = {
    id: "play-type",
    icon: <UnitLetter size={16} unit={editor.document.unit} />,
    label: "Play type",
    value: formatClassification(editor.document),
    title: `${unitName(editor.document.unit)} play — the type it is filed under`,
    data: { unit: editor.document.unit },
    detail: (
      <ClassificationPanel
        concepts={playbook.snapshot.concepts}
        formations={allFormations}
        onAddPlayType={addPlayType}
        onApply={applyClassification}
        onDismiss={() => setSidebarPopover(null)}
        play={editor.document}
        playbook={playbook.snapshot.playbook}
      />
    ),
  };
  const classification = (
    <PlayClassificationControl
      concepts={playbook.snapshot.concepts}
      formations={allFormations}
      onAddPlayType={addPlayType}
      onApply={applyClassification}
      onDismiss={() => setOpenMenu(null)}
      onToggle={() => toggleMenu("classify")}
      open={openMenu === "classify"}
      phone={phoneWorkspace}
      play={editor.document}
      playbook={playbook.snapshot.playbook}
    />
  );

  const commands = paletteCommands({
    defenses: stockDefensiveCalls.map((call) => ({
      id: call.formation.id,
      name: call.formation.name,
    })),
    formations: allFormations,
    savedPlays: playbook.snapshot.members.map((member) => ({
      id: member.playId,
      name: member.name,
    })),
    zonesHidden,
  });
  const paletteOverlay = nextChrome?.palette ? (
    <ChromeSlot
      draw={nextChrome.palette}
      parts={{
        actions,
        commands,
        focused,
        onClose: () => setOverlay(null),
      }}
    />
  ) : (
    <CommandPalette
      actions={actions}
      commands={commands}
      onClose={() => setOverlay(null)}
    />
  );
  /**
   * Tool names beside the glyphs (issue #65): off until the Coach asks, so
   * the rail keeps the original's footprint; the Aa control that asks is a
   * tap away, and the answer is remembered per device.
   */
  /**
   * What Print & export reads: every stored play with the open one standing
   * in for its copy, so the sheet shows what is on the field (issue #69).
   */
  const outputPorts = useMemo(
    () => ({
      library: runtime.library,
      loadLibrary: async () => {
        const open = editorStore.getSnapshot().document;
        const envelope = await Promise.resolve()
          .then(() => runtime.repository.loadPlaybook(open.playbookId))
          .catch(() => undefined);
        if (!envelope) return { plays: [open], concepts: [] };
        // The book reads in the install order once the Coach sets one
        // (issue #166); until then, in library order as before.
        const order = envelope.playbook.playOrder;
        const plays = inInstallOrder(
          envelope.plays.map((play) => ({
            playId: play.id,
            play: play.id === open.id ? open : play,
          })),
          order,
        ).map(({ play }) => play);
        return {
          plays: plays.some(({ id }) => id === open.id)
            ? plays
            : [open, ...plays],
          concepts: envelope.concepts,
          ...(order && order.length > 0 ? { installOrder: true } : {}),
        };
      },
    }),
    [editorStore, runtime.library, runtime.repository],
  );
  const outputSpecKey = `${outputSpec.format}:${outputSpec.source.kind}:${activeView}`;
  const rememberOutput = useCallback(
    (ran: Omit<OutputPreset, "id" | "atMs">) => {
      setOutputPresets((current) => {
        const next = rememberPreset(current, {
          ...ran,
          id: `${ran.format}-${ran.sourceKind}`,
          atMs: Date.now(),
        });
        void runtime.library.saveOutputPresets(next).catch(() => undefined);
        return next;
      });
    },
    [runtime.library],
  );
  const recentOutputs: readonly MenuEntry[] = outputPresets.map((preset) => ({
    id: `preset:${preset.id}`,
    label: preset.name,
    title: "Run this output again",
  }));
  /**
   * Overlays any destination can open: Settings, from the sidebar's foot in
   * the editor and from the header's end on the Playbooks and Tips pages
   * (ADR 0074); the shortcut reference, from Help; the Conflict Inbox, from
   * Settings' Account tab.
   */
  const settingsCloud: SettingsDialogProps["cloud"] = {
    identity,
    onKeepLocalData: async () => {
      await identity.signOut();
    },
    onOpenConflicts: () => setOverlay("conflicts"),
    onRemoveLocalData: async () => {
      await identity.signOut();
      await runtime.destroyLocalData();
    },
    snapshot: syncSnapshot,
    sync,
  };
  const settingsProps: Omit<SettingsDialogProps, "backup" | "cloud"> = {
    field: fieldPreference,
    fieldProfile: settingsFieldProfile,
    onClose: () => setOverlay(null),
    onField: setFieldPreference,
    onTab: setSettingsTab,
    onTheme: setThemePreference,
    tab: settingsTab,
    theme: themePreference,
    version:
      typeof __CHALK_VERSION__ === "string" && __CHALK_VERSION__
        ? __CHALK_VERSION__
        : undefined,
    onPageKind: (pageKind) =>
      setPresentation((current) => ({ ...current, pageKind })),
    onRestoreVersion: restoreVersion,
    onTypePreset: (typePreset) =>
      setPresentation((current) => ({ ...current, typePreset })),
    pageKind: presentation.pageKind,
    playbookSettings: settingsPlaybookSettings,
    typePreset: presentation.typePreset,
    versions: editor.versions,
  };
  const sharedOverlays = (
    <>
      {overlay === "shortcuts" ? (
        <ShortcutReference onClose={() => setOverlay(null)} />
      ) : null}
      {overlay === "conflicts" && sync ? (
        conflictInbox ? (
          conflictInbox(() => setOverlay(null))
        ) : (
          <ConflictInboxHost onClose={() => setOverlay(null)} sync={sync} />
        )
      ) : null}
      {overlay === "settings" && settingsDialog
        ? settingsDialog({
            ...settingsProps,
            backup: <BackupPanel runtime={runtime} />,
            cloud: settingsCloud,
          })
        : null}
      {overlay === "settings" && !settingsDialog ? (
        <SettingsOverlay
          {...settingsProps}
          account={
            <>
              <SettingsCard
                hint="Sign in to keep your playbooks in sync across devices."
                title="Cloud sync"
              >
                <AccountPanel expanded {...settingsCloud} />
              </SettingsCard>
              <SettingsCard
                hint="An encrypted file of every playbook on this device. A passphrase you lose cannot be recovered."
                title="Backup"
              >
                <BackupPanel runtime={runtime} />
              </SettingsCard>
            </>
          }
        />
      ) : null}
    </>
  );
  const canResetPositions =
    animationPlan.items.length > 0 &&
    (visibleClock.playing || visibleClock.timeMs !== animationPlan.startMs);
  const tabBarParts: TabBarParts = {
    page:
      // Print & export is the open Play's, so its tab stays open (board 35).
      activeView === "Editor" || activeView === "Print"
        ? "editor"
        : activeView === "Playbooks"
          ? playbooksPage === "playbooks" && bookOpen && bookTab === "plans"
            ? "game-plans"
            : "playbooks"
          : "elsewhere",
    play: {
      id: editor.document.id,
      name: editor.document.name,
      unit: editor.document.unit,
    },
    plays: playbook.snapshot.members.map(({ playId, name, unit }) => ({
      id: playId,
      name,
      unit,
    })),
    openPlay: (playId) => {
      if (interactionRef.current.drawing) {
        dispatchFieldRef.current({ type: "escape" });
      }
      if (playId !== editor.document.id) void playbook.loadPlay(playId);
      goToView("Editor");
    },
    actions,
    undo: { ...editor.undo, run: undo, runRedo: redo },
    rename: {
      draft: editor.draftPlayName,
      set: editorStore.setPlayNameDraft,
      commit: commitPlayName,
      reset: editorStore.resetPlayNameDraft,
    },
    zoom: {
      percent: zoomPercentage,
      zoomIn: () =>
        setCamera((current) => zoomCamera(current, 1 / 1.25, EDITOR_FRAME)),
      zoomOut: () =>
        setCamera((current) => zoomCamera(current, 1.25, EDITOR_FRAME)),
      fit: () => setCamera(fitCamera(EDITOR_FRAME)),
      fitSelection: showSelection,
      centerBall: showTheBall,
      snapping: snapEnabled,
      toggleSnapping: () => setSnapEnabled((enabled) => !enabled),
    },
    session: identitySession,
    // Board 26 draws Focus mode on a desktop; a narrower screen keeps its bar.
    focused: focused && !sidebarFloats,
    ...(canResetPositions ? { resetPositions: resetPlay } : {}),
    versions: {
      open: openMenu === "versions",
      onOpenChange: (open) => setOpenMenu(open ? "versions" : null),
      list: editor.versions,
      snapshot: createVersion,
      restore: restoreVersion,
    },
    recentOutputs,
  };
  const header = nextChrome ? (
    <ChromeSlot draw={nextChrome.tabBar} parts={tabBarParts} />
  ) : (
    <Header
      actions={actions}
      activeView={activeView}
      canResetPositions={canResetPositions}
      classification={classification}
      commitPlayName={commitPlayName}
      demoPlayName={demoPlayName}
      focused={focused}
      onCloseMenu={() => setOpenMenu(null)}
      onClassify={() => toggleMenu("classify")}
      onCreateVersion={createVersion}
      onMenu={toggleMenu}
      onRedo={redo}
      onResetPositions={resetPlay}
      onRestoreVersion={restoreVersion}
      onUndo={undo}
      onView={goToView}
      openMenu={openMenu}
      playName={editor.draftPlayName}
      resetPlayName={editorStore.resetPlayNameDraft}
      runtime={runtime}
      onOpenSidebar={() => setSidebarOpen(true)}
      phone={phoneWorkspace}
      recentOutputs={recentOutputs}
      wristband={{
        rows: libraryRows,
        picks: effectiveWristbandPicks,
        onToggle: toggleWristbandPick,
      }}
      setPlayName={editorStore.setPlayNameDraft}
      undo={editor.undo}
      unit={editor.document.unit}
      versions={editor.versions}
      zonesHidden={zonesHidden}
    />
  );

  // The handle that brings the inspector back. Beside the field on a tablet;
  // on a phone it floats in the field's bottom corner, where the canvas is
  // empty around a fitted field (issue #92). The new shell on an upright
  // iPad has none, so the field keeps the full width while nothing is
  // picked (board 15).
  const inspectorStub = (
    <button
      className="inspector-stub"
      onClick={() => setInspectorOpen(true)}
      title="Show the inspector — ⌥1"
      type="button"
    >
      Inspector
    </button>
  );
  /**
   * What the phone's quick tray offers right now, or nothing. A line being
   * drawn has the Done button in the tools and nothing to be given yet; a
   * motion or a ball flight has no catalogue of its own, so they get no row
   * rather than somebody else's. The new shell's sheet carries a man's
   * quick calls in his rows, so it draws no tray.
   */
  const quickTray = (() => {
    if (!phoneWorkspace || nextPhone || interaction.drawing) return null;
    if (selectedPath) {
      const who = editor.document.players.find(
        ({ id }) => id === selectedPath.playerId,
      );
      const calls =
        selectedPath.kind === "route"
          ? who
            ? routeCallsFor(editor.document, who)
            : routePresetNames
          : selectedPath.kind === "block"
            ? quickBlockCalls
            : defensiveLineKinds.has(selectedPath.kind) && who
              ? assignmentCallsFor(editor.document, who)
              : [];
      if (calls.length === 0) return null;
      return (
        <QuickTray
          calls={calls}
          ref={quickTrayRef}
          heading={
            who?.label.trim() ? `${who.label.trim()} · Redraw` : "Redraw"
          }
          onApply={(presetKey) => runLinePreset(selectedPath.id, presetKey)}
          running={
            new Set(
              selectedPath.preset === undefined ? [] : [selectedPath.preset],
            )
          }
          title="Redraw this line as one of the calls it can be"
        />
      );
    }
    if (selectedPlayer) {
      const defense = selectedPlayer.unit === "defense";
      const lineman = isLineman(selectedPlayer);
      const quarterback = isQuarterback(editor.document, selectedPlayer);
      const what =
        defense || quarterback ? "Assignments" : lineman ? "Blocks" : "Routes";
      const name = selectedPlayer.label.trim();
      return (
        <QuickTray
          ref={quickTrayRef}
          calls={
            defense
              ? assignmentOfferFor(editor.document, selectedPlayer).own
              : lineman
                ? quickBlockCalls
                : routeCallsFor(editor.document, selectedPlayer)
          }
          heading={name ? `${name} · ${what}` : what}
          onApply={(presetKey) =>
            runQuickCall(presetKey, defense || lineman ? "line" : "route")
          }
          running={playerPresets(selectedPlayer)}
          title={
            defense
              ? "Give him this call — it replaces what he was doing"
              : lineman
                ? "Give him this block — the one he has takes it off"
                : quarterback
                  ? "Give him this call — drawn from where he takes the snap"
                  : "Run this route — drawn from his own stance"
          }
        />
      );
    }
    return null;
  })();
  // The only report of a failed write, so the draft a Coach could not save
  // stays recoverable on every screen, a phone's included (issue #97).
  const saveStateButton = (
    <button
      aria-label={localSaveMessage(editor.localSave)}
      className={`save-state ${editor.localSave.phase}`}
      data-save-duration-ms={
        "durationMs" in editor.localSave
          ? editor.localSave.durationMs
          : undefined
      }
      data-save-within-budget={
        "withinBudget" in editor.localSave
          ? editor.localSave.withinBudget
          : undefined
      }
      disabled={editor.localSave.phase !== "error"}
      onClick={retrySave}
      title={localSaveDetail(editor.localSave)}
    >
      {localSaveStatus(editor.localSave)}
    </button>
  );

  /** The play's own men and what each is asked to do (ADR 0058). */
  const roster = useMemo(() => rosterFor(editor.document), [editor.document]);
  /** The new shell's panels for each selection (W-000015), in a phone's sheet too (W-000018). */
  const nextPanels = nextField ? nextChrome?.inspector : undefined;
  /**
   * The man whose panel shows: the one picked, or in the new shell the one
   * a line in hand is drawn from, as board 24 keeps his panel open.
   */
  const drawingFromId = interaction.drawing?.playerId;
  const inspectedPlayer =
    selectedPlayer ??
    (nextPanels && drawingFromId !== undefined
      ? editor.document.players.find(({ id }) => id === drawingFromId)
      : undefined);
  const RoutePanel = nextPanels?.route ?? RouteInspector;
  /**
   * How the new shell's panels edit: one undo entry each, or a drag's run of
   * edits joined into one until it ends.
   */
  const panelEdits = {
    edit: (
      build: BuildEdit,
      options?: { readonly coalesce?: boolean },
    ): void => {
      // A drag across a well or a slider keeps the panel that it started
      // in; a pick puts a panel over the field away, as today's drawer does.
      if (options?.coalesce) queueEdit(build, { coalesce: true });
      else {
        putInspectorAway();
        runPanelEdit(build, {});
      }
    },
    endGesture: (): void => editorStore.endCoalescing(),
  };
  const PlayerPanel = nextPanels?.player ?? PlayerInspector;
  /** Two men or more picked out, which the new shell gives a panel (board 06). */
  const groupPicked =
    nextPanels !== undefined &&
    !interaction.drawing &&
    selection.filter(({ kind }) => kind === "player").length >= 2;
  const selectedRosterRow = inspectedPlayer
    ? roster.rows.find(({ player }) => player.id === inspectedPlayer.id)
    : undefined;
  /** A defender's own calls and the rest, for the panel that is about him. */
  const selectedAssignmentOffer =
    inspectedPlayer?.unit === "defense"
      ? assignmentOfferFor(editor.document, inspectedPlayer)
      : undefined;
  const selectedLineOwner = selectedPath
    ? editor.document.players.find(({ id }) => id === selectedPath.playerId)
    : undefined;
  /** The new shell's Redraw calls for a picked block or defender's line. */
  const redrawGroup =
    nextPanels && selectedPath && selectedLineOwner
      ? redrawCalls(selectedPath, selectedLineOwner)
      : undefined;
  /** The spot he plays, for a man with no letter of his own (LT, C). */
  const selectedLineMark = selectedLineOwner
    ? roster.rows.find(({ player }) => player.id === selectedLineOwner.id)?.mark
    : undefined;
  const selectedLineTitle = selectedPath
    ? lineTitle(
        selectedPath,
        editor.document.paths
          .slice(
            0,
            editor.document.paths.findIndex(({ id }) => id === selectedPath.id),
          )
          .filter(
            ({ kind, playerId }) =>
              kind === selectedPath.kind && playerId === selectedPath.playerId,
          ).length,
      )
    : undefined;
  const selectedThing:
    | { readonly kind: "player"; readonly row?: RosterRow }
    | { readonly kind: "path"; readonly name: string }
    | { readonly kind: "label" }
    | undefined = selectedPlayer
    ? {
        kind: "player",
        ...(selectedRosterRow ? { row: selectedRosterRow } : {}),
      }
    : selectedPath
      ? { kind: "path", name: lineKindWord(selectedPath) }
      : selectedLabel
        ? { kind: "label" }
        : undefined;
  /**
   * The panels the Coach came through to reach this one. Going from a man
   * to one of his lines, the line's back arrow goes back to the man, not all
   * the way to the roster. Anything but one thing picked — nothing, or a
   * group — starts the trail over.
   */
  const [panelTrail, setPanelTrail] = useState<{
    readonly current: FieldItemRef | undefined;
    readonly back: readonly FieldItemRef[];
  }>({ current: undefined, back: [] });
  const onlyPick = selection.length === 1 ? selection[0] : undefined;
  if (!sameFieldItem(panelTrail.current, onlyPick)) {
    setPanelTrail({
      current: onlyPick,
      back:
        onlyPick && panelTrail.current
          ? [...panelTrail.back, panelTrail.current].slice(-PANEL_TRAIL_LIMIT)
          : [],
    });
  }
  const stillThere = ({ kind, id }: FieldItemRef): boolean =>
    kind === "player"
      ? editor.document.players.some((man) => man.id === id)
      : kind === "path"
        ? editor.document.paths.some((path) => path.id === id)
        : editor.document.labels.some((label) => label.id === id);
  let backIndex = panelTrail.back.length - 1;
  while (backIndex >= 0 && !stillThere(panelTrail.back[backIndex]!)) {
    backIndex -= 1;
  }
  const backPick = panelTrail.back[backIndex];
  /** What the back arrow says it goes to, or nothing for the play. */
  const backLabel = ((): string | undefined => {
    if (!backPick) return undefined;
    const markOf = (playerId: string) => {
      const row = roster.rows.find(({ player }) => player.id === playerId);
      return row?.mark || row?.player.label.trim() || "the player";
    };
    if (backPick.kind === "player") return markOf(backPick.id);
    if (backPick.kind === "label") return "the note";
    const path = editor.document.paths.find(({ id }) => id === backPick.id);
    return path
      ? `${markOf(path.playerId)}'s ${lineKindWord(path).toLowerCase()}`
      : undefined;
  })();
  /** A panel's back arrow: the panel before it, or the play. */
  const stepBack = (): void => {
    if (!backPick) {
      dispatchField({ type: "escape" });
      return;
    }
    setPanelTrail({
      current: backPick,
      back: panelTrail.back.slice(0, backIndex),
    });
    focusInteraction({ pick: { kind: "items", items: [backPick] } });
  };
  /** A row of the roster is the man on the field: the same pick. */
  const selectRosterPlayer = (playerId: string) => {
    if (activeTool === "text") selectTool("select");
    focusInteraction({
      pick: { kind: "items", items: [{ kind: "player", id: playerId }] },
    });
    if (phoneWorkspace) setSheetSnap("full");
  };

  const defensePlay = editor.document.unit === "defense";
  // The side the play is drawn for, and the side it is drawn against.
  const playUnit = defensePlay ? "defense" : "offense";
  const shadowUnit = defensePlay ? "offense" : "defense";
  const shadowName = defensePlay ? "Shadow offense" : "Shadow defense";
  const defenderCount = editor.document.players.filter(
    ({ unit }) => unit === "defense",
  ).length;
  /** The other unit's men: the shadow, which may not be there yet. */
  const shadowCount = defensePlay
    ? editor.document.players.length - defenderCount
    : defenderCount;
  // The rail's names for the set and the shadow it adds (ADR 0077), each
  // with the key that opens the same browser.
  const railSetName = defensePlay
    ? "Add or change the defense — ⇧⌘D"
    : "Add or change the formation — ⇧⌘F";
  const railShadowAddName = `Add a ${shadowName.toLowerCase()} — ${
    defensePlay ? "⇧⌘F" : "⇧⌘D"
  }`;
  // The play call on the rail (ADR 0078): the concept on an offensive play
  // and the coverage on a defensive one, in the picker the inspector's row
  // opens. Grey while nobody on the field could run one.
  const railCallGroup = defensePlay ? "coverage" : "concept";
  const railCallName = defensePlay
    ? "Add or change the coverage"
    : "Add or change the concept";
  const railCallReady = presetChoices.some(
    ({ group, available }) => group === railCallGroup && available,
  );
  // A call moved by hand names the one it came from, so the variant keeps
  // its front and coverage in view.
  const callName =
    defenderCount > 0
      ? defensiveCallName(editor.document, defensiveCalls)
      : "No defense yet";
  const formationName = onFieldFormation?.name ?? "Custom alignment";
  const openFormations = () => {
    setSidebarPopover(null);
    if (sidebarFloats) setSidebarOpen(false);
    setOverlay("formations");
  };
  const openDefenses = () => {
    setSidebarPopover(null);
    if (sidebarFloats) setSidebarOpen(false);
    setOverlay("defenses");
  };
  const formationPicker = (
    <button
      className="wide-picker"
      data-current-formation={onFieldFormation?.id}
      onClick={openFormations}
      title="Browse formations — ⇧⌘F"
      type="button"
    >
      <span>{formationName}</span>
      <span>{onFieldFormation?.personnelLabel ?? "–"} &nbsp;›</span>
    </button>
  );
  const defensePicker = (
    <button
      className="wide-picker"
      data-current-defense={onFieldCall?.formation.id}
      onClick={openDefenses}
      title="Browse defenses — ⇧⌘D"
      type="button"
    >
      <span>{callName}</span>
      <span>
        {onFieldCall
          ? onFieldCall.formation.description
          : defenderCount > 0
            ? `${defenderCount} men`
            : "–"}{" "}
        &nbsp;›
      </span>
    </button>
  );
  const shadowLook = defensePlay ? formationName : callName;
  const layersShown = fieldLayers.filter(({ on }) => on).length;
  const libraryPanel = (
    <LibraryPanel
      currentPlayId={editor.document.id}
      onBrowse={() => setOverlay("playbook")}
      onCancelVariation={playbook.cancelVariation}
      onCommitVariation={playbook.commitVariation}
      onDelete={playbook.removePlay}
      onDetach={playbook.detach}
      onLoad={(playId) => {
        if (interactionRef.current.drawing) {
          dispatchFieldRef.current({ type: "escape" });
        }
        void playbook.loadPlay(playId);
      }}
      onNoteCommit={playbook.noteCommit}
      onPush={playbook.push}
      onScope={playbook.setScope}
      onToggleOpen={playbook.toggleOpen}
      onTogglePick={playbook.togglePick}
      onVariationDraft={playbook.setVariationDraft}
      pickIds={playbook.pickIds}
      report={playbook.report}
      scope={playbook.scope}
      snapshot={playbook.snapshot}
      storedOpen={playbook.storedOpen}
      variationDraft={playbook.variationDraft}
      variationOpen={playbook.variationOpen}
    />
  );
  const sidebarThisPlay: readonly SidebarRowSpec[] = [
    {
      id: "formation",
      icon: <UnitLetter size={16} unit={playUnit} />,
      label: defensePlay ? "Defensive call" : "Formation",
      value: defensePlay ? callName : formationName,
      title: defensePlay ? "Browse defenses — ⇧⌘D" : "Browse formations — ⇧⌘F",
      onOpen: defensePlay ? openDefenses : openFormations,
      data: defensePlay
        ? { "current-defense": onFieldCall?.formation.id }
        : { "current-formation": onFieldFormation?.id },
      below: (
        <div className="sidebar-below">
          <ResetRow
            onReset={resetMen}
            resets={
              defensePlay ? alignmentResets.defense : alignmentResets.offense
            }
            side={defensePlay ? "defense" : "offense"}
          />
        </div>
      ),
    },
    {
      id: "ball",
      icon: "ball",
      label: "Ball on",
      value: ballSpotActions.find(({ on }) => on)?.name ?? "Middle",
      aside: <Hint about="the formation">{formationHint}</Hint>,
      detail: (
        <div className="segments">
          {ballSpotActions.map((spot) => (
            <button
              aria-pressed={spot.on}
              className={spot.on ? "active" : undefined}
              disabled={!spot.available}
              key={spot.spot}
              onClick={() => spotTheBall(spot.spot)}
              title={spot.title}
              type="button"
            >
              {spot.name}
            </button>
          ))}
        </div>
      ),
    },
    {
      id: "shadow",
      icon: (
        <UnitLetter
          off={!shadowOnField || shadowCount === 0}
          shadow
          size={16}
          unit={shadowUnit}
        />
      ),
      label: shadowName,
      value: shadowOnField ? shadowLook : "hidden",
      aside: (
        <Hint about="the shadow">
          {defensePlay
            ? "The offense here is a look to draw the call against, not the play. Hide it to read the call alone; it stays in the play, off the field."
            : "The defense here is a look to draw against, not the play. Hide it to read the concept alone; it stays in the play, off the field."}
        </Hint>
      ),
      detail: (
        <>
          {/* The popover's title names the shadow, so the switch needs no
              label of its own. */}
          <div className="segment-row shadow-row">
            <div className="segments">
              <button
                aria-pressed={shadowOnField}
                className={shadowOnField ? "active" : undefined}
                onClick={() => {
                  if (!shadowOnField) toggleShadow();
                }}
                title={`Draw the ${shadowName.toLowerCase()} under the play`}
                type="button"
              >
                Shown
              </button>
              <button
                aria-pressed={!shadowOnField}
                className={shadowOnField ? undefined : "active"}
                onClick={() => {
                  if (shadowOnField) toggleShadow();
                }}
                title={`Take the ${shadowName.toLowerCase()} off the field — it stays in the play`}
                type="button"
              >
                Hidden
              </button>
            </div>
          </div>
          {defensePlay ? formationPicker : defensePicker}
          <ResetRow
            onReset={resetMen}
            resets={
              defensePlay ? alignmentResets.offense : alignmentResets.defense
            }
            side={defensePlay ? "offense" : "defense"}
          />
        </>
      ),
    },
  ];
  // Show on field and the Library are reached for less often than the set,
  // the ball and the shadow, so they fold away under one heading the device
  // remembers (ADR 0074).
  const sidebarFoldKey = "sidebar:view-library";
  const sidebarFoldRows: readonly SidebarRowSpec[] = [
    {
      id: "layers",
      icon: "layers",
      label: "Show on field",
      value:
        layersShown < fieldLayers.length
          ? `${layersShown} of ${fieldLayers.length}`
          : "All shown",
      detail: <LayerToggles layers={fieldLayers} onToggle={toggleFieldLayer} />,
    },
    {
      id: "library",
      icon: "library",
      label: "Library",
      value: librarySummary,
      aside: (
        <LibraryAside
          count={playbook.snapshot.members.length}
          onStartVariation={startVariation}
        />
      ),
      detail: libraryPanel,
    },
  ];
  const closeSidebarPopover = () => {
    setSidebarPopover(null);
    if (sidebarFloats) setSidebarOpen(false);
  };
  // The sidebar's foot: Settings and Help, one home each (ADR 0074). A
  // phone's header has no Print & export, so its drawer carries it first.
  const sidebarFooter: readonly SidebarRowSpec[] = [
    ...(phoneWorkspace
      ? [
          {
            id: "print",
            icon: "print",
            label: "Print & export",
            title: "Print preview and every output",
            onOpen: () => {
              closeSidebarPopover();
              actions.output?.();
            },
          } satisfies SidebarRowSpec,
        ]
      : []),
    {
      id: "settings",
      icon: "settings",
      label: "Settings",
      title: "Settings — field, playbook, appearance, account",
      onOpen: () => {
        closeSidebarPopover();
        setOverlay("settings");
      },
    },
    {
      id: "help",
      icon: "help",
      label: "Help",
      title: "Help — tutorials and shortcuts",
      detail: (
        <div className="menu-panel sidebar-help">
          <HelpEntries actions={actions} onDismiss={closeSidebarPopover} />
        </div>
      ),
    },
  ];
  const sidebar = (tools: ReactNode, folded: boolean) => (
    <PlaySidebar
      drawer={sidebarFloats}
      folded={folded}
      onExpand={() => setSidebarOpen(true)}
      fold={{
        label: "View & library",
        open: chrome.open[sidebarFoldKey] === true,
        onToggle: () => {
          if (sidebarFoldRows.some(({ id }) => id === sidebarPopover)) {
            setSidebarPopover(null);
          }
          toggleDisclosure(sidebarFoldKey);
        },
        rows: sidebarFoldRows,
      }}
      footer={sidebarFooter}
      onClose={() => setSidebarOpen(false)}
      onCollapse={sidebarFloats ? undefined : () => setSidebarOpen(false)}
      onOpen={setSidebarPopover}
      open={sidebarPopover}
      status={
        phoneWorkspace ? (
          <span
            className={`sidebar-save ${editor.localSave.phase}`}
            role="status"
          >
            {localSaveMessage(editor.localSave)}
          </span>
        ) : undefined
      }
      name={
        phoneWorkspace ? (
          <PlayNameInput
            commitPlayName={commitPlayName}
            playName={editor.draftPlayName}
            resetPlayName={editorStore.resetPlayNameDraft}
            setPlayName={editorStore.setPlayNameDraft}
          />
        ) : undefined
      }
      thisPlay={sidebarThisPlay}
      tools={tools}
    />
  );

  const labelDensity = resolveTypeDensity(presentation).label;
  /**
   * The play's timeline: under the field where there is room for it, and on
   * a phone in the status bar's one row beside the zoom, where the readouts
   * a wider bar carries have gone.
   */
  const playbackBar =
    animationPlan.items.length > 0 ? (
      <div className="timeline-dock" ref={timelineRef}>
        <PlaybackBar
          clock={visibleClock}
          compact={phoneWorkspace}
          onPlay={togglePlay}
          onRate={changeRate}
          onReset={resetPlay}
          onSeek={seekPlay}
          plan={animationPlan}
        />
      </div>
    ) : null;
  const picking =
    coverPick !== undefined && selectedPlayer?.id === coverPick
      ? selectedPlayer
      : undefined;
  /**
   * Select and Hand (ADR 0079): the head of the rail on a desktop or a
   * tablet, and the start of the tool row on a phone (ADR 0085), where the
   * row's buttons narrow to make room. Select picks and moves, and its drag on the grass boxes in a
   * group; Hand moves the field from anywhere. Pressing the one that is on
   * leaves it on.
   */
  const pointerPair = (
    <div aria-label="Pointer" className="rail-pointer" role="group">
      {pointerTools.map((tool) => (
        <button
          aria-label={tool.name}
          aria-pressed={activeTool === tool.id}
          className={activeTool === tool.id ? "active" : ""}
          key={tool.id}
          onClick={() => selectTool(tool.id)}
          title={tool.title}
          type="button"
        >
          <RailIcon glyph={tool.glyph} />
        </button>
      ))}
    </div>
  );
  const labelsTooSmall =
    labelDensity * (fieldWidthPx / camera.width) < SMALL_LABEL_PX;
  const cameraNote = fieldCameraNote({
    tool: activeTool,
    zoom: !isAtFit(camera, EDITOR_FRAME)
      ? "in"
      : camera.width > EDITOR_FRAME.width * 1.005
        ? "out"
        : "fit",
    labelsTooSmall,
    selectionCount: selection.length,
    playerSelected: selection.length === 1 && selection[0]!.kind === "player",
    drawing: interaction.drawing !== undefined,
    animating: showAnimation,
  });
  const statusHint = picking
    ? COVER_PICK_HINT
    : editorStatusHint({
        view:
          activeView === "Print"
            ? "print"
            : activeView === "Demo"
              ? "demo"
              : "editor",
        tool: activeTool,
        atFit: isAtFit(camera, EDITOR_FRAME),
        selectionCount: selection.length,
        playerSelected:
          selection.length === 1 && selection[0]!.kind === "player",
        drawing: interaction.drawing
          ? {
              depthBuffer: interaction.drawing.depthBuffer,
              mode: interaction.drawing.mode,
            }
          : undefined,
        labelsTooSmall,
        animating: showAnimation,
        firstUse:
          playbook.snapshot.members.length === 0 &&
          editor.document.players.length === 0 &&
          editor.document.labels.length === 0,
      });

  if (activeView === "Present" && present) {
    const Present = present;
    return (
      <Present
        clock={visibleClock}
        onLeave={() => goToView("Editor")}
        onPlay={togglePlay}
        onRate={changeRate}
        onReset={resetPlay}
        onSeek={seekPlay}
        onStep={(direction) => playbook.stepFamily(direction)}
        plan={animationPlan}
        playName={editor.document.name}
        positionLine={playbook.presentLine}
        scene={scene}
        svgRef={fieldSvgRef}
      />
    );
  }

  if (activeView === "Present") {
    return (
      <div className="chalk-shell view-present">
        <PresentMode
          onLeave={() => goToView("Editor")}
          onStep={(direction) => playbook.stepFamily(direction)}
          playName={editor.document.name}
          positionLine={playbook.presentLine}
          scene={scene}
          svgRef={fieldSvgRef}
          timeline={
            animationPlan.items.length > 0 ? (
              <div ref={timelineRef}>
                <PlaybackBar
                  clock={visibleClock}
                  onPlay={togglePlay}
                  onRate={changeRate}
                  onReset={resetPlay}
                  onSeek={seekPlay}
                  plan={animationPlan}
                />
              </div>
            ) : null
          }
        />
      </div>
    );
  }

  if (activeView === "Print" && printExport) {
    return printExport({
      // The new shell's tab bar stays over Print & export (board 35).
      tabBar: nextChrome ? header : tabBar,
      currentPlay: editor.document,
      formations: allFormations,
      initial: outputSpec,
      onClose: () => goToView("Editor"),
      onRan: rememberOutput,
      ports: outputPorts,
      presentation,
      snapshot: playbook.snapshot,
    });
  }

  if (activeView === "Print") {
    return (
      <div className="chalk-shell view-print">
        {header}
        <OutputWorkspace
          currentPlay={editor.document}
          formations={allFormations}
          initial={outputSpec}
          key={outputSpecKey}
          onClose={() => goToView("Editor")}
          onRan={rememberOutput}
          ports={outputPorts}
          presentation={presentation}
          snapshot={playbook.snapshot}
        />
        <div className="statusbar">
          <span>{statusHint}</span>
        </div>
      </div>
    );
  }

  if (activeView === "Demo") {
    return (
      <div className="chalk-shell view-demo">
        {header}
        <DemoMode
          initialTourId={demoTourId}
          onOpenInEditor={openDemoInEditor}
          onTourChange={(next) => setDemoPlayName(next.playName)}
          titled={Boolean(nextChrome)}
        />
        <div className="statusbar">
          <span>{statusHint}</span>
        </div>
      </div>
    );
  }

  if (activeView === "Playbooks") {
    // The Playbook and the Game plans are one destination with two pages;
    // opening a Play from either steps back into the editor with it.
    /**
     * The default Field Profile of the open book, which a Play started from
     * the shelf or a set is drawn on rather than whatever the last Play used.
     */
    const openBookFieldProfile = async (): Promise<FieldProfile> => {
      const book = await runtime.library.getPlaybook();
      return (
        book?.fieldProfiles.find(
          ({ id }) => id === book.defaultFieldProfileId,
        ) ??
        book?.fieldProfiles[0] ??
        editorStore.getSnapshot().document.fieldProfile
      );
    };

    /**
     * Opens another book from the shelf (ADR 0060): the runtime reads from it
     * from here on, its saved sets replace the last book's, and the editor
     * takes up the Play the Coach last changed in it — or a blank one when
     * the book is empty. The book that is already open just opens.
     */
    const openBook = async (playbookId: string): Promise<boolean> => {
      if (playbookId !== runtime.library.playbookId) {
        if (!canSwitchPlay(editorStore.getSnapshot().localSave.phase)) {
          return false;
        }
        setCoachFormations(await runtime.openPlaybook(playbookId));
        await takeUpBookPlay();
      }
      setBookOpen(true);
      return true;
    };

    /**
     * The editor takes up the Play the Coach last changed in the open book,
     * or — in an empty book — a blank one that is written only once he puts
     * something on it, so opening a book never leaves an untitled Play in it
     * (issue #166).
     */
    const takeUpBookPlay = async (): Promise<void> => {
      const snapshot = await runtime.library.loadSnapshot();
      const recent = [...(snapshot?.members ?? [])].sort(
        (left, right) => right.updatedAtMs - left.updatedAtMs,
      )[0];
      if (recent) {
        await playbook.loadPlay(recent.playId);
        return;
      }
      await editorStore.showUnsavedPlay(
        emptyPlayDocument({
          playbookId: runtime.library.playbookId,
          fieldProfile: await openBookFieldProfile(),
        }),
      );
      await playbook.refresh();
    };

    /** The books and every Play read again, after the shelf changed. */
    const refreshShelf = async (): Promise<void> => {
      const [books, plays] = await Promise.all([
        runtime.library.listPlaybooks(),
        runtime.library.listEveryPlaySummary(),
      ]);
      setPlaybookSummaries(books);
      setEveryPlay(plays);
    };

    /**
     * Putting away or deleting the open book first opens the one edited
     * most recently after it, and the Coach stays on the shelf.
     */
    const stepOutOf = async (playbookId: string): Promise<boolean> => {
      if (playbookId !== runtime.library.playbookId) return true;
      const next = sortShelf(
        playbookSummaries.filter(
          ({ archivedAtMs, id }) =>
            id !== playbookId && archivedAtMs === undefined,
        ),
        "recent",
      )[0];
      if (!next || !(await openBook(next.id))) return false;
      setBookOpen(false);
      return true;
    };

    const bookName = (playbookId: string) =>
      playbookSummaries.find(({ id }) => id === playbookId)?.name ??
      "the playbook";

    const shelfActions = {
      onRename: async (playbookId: string, name: string) => {
        await runtime.renamePlaybook(playbookId, name);
        if (playbookId === runtime.library.playbookId) {
          await playbook.refresh();
        }
        await refreshShelf();
      },
      onDuplicate: async (playbookId: string) => {
        const from = bookName(playbookId);
        const name = copyNameFor(
          from,
          playbookSummaries.map(({ name: taken }) => taken),
        );
        await runtime.duplicatePlaybook(playbookId, name);
        await refreshShelf();
        setLibraryNotice(`${name} — a copy of ${from}, on the shelf.`);
      },
      onArchive: async (playbookId: string, archived: boolean) => {
        if (archived && !(await stepOutOf(playbookId))) return;
        await runtime.setPlaybookArchived(playbookId, archived);
        await refreshShelf();
        setLibraryNotice(
          archived
            ? `${bookName(playbookId)} is archived. Restore it from Archived.`
            : `${bookName(playbookId)} is back on the shelf.`,
        );
      },
      onDelete: async (playbookId: string) => {
        const name = bookName(playbookId);
        if (!(await stepOutOf(playbookId))) return;
        await runtime.deletePlaybook(playbookId);
        await refreshShelf();
        setLibraryNotice(`${name} is deleted.`);
      },
    };

    /**
     * Copies or moves a Play into another book (issue #166). A Play moved out
     * of the editor leaves it for the book's next Play, or a blank one.
     */
    const transferPlay = async (
      playId: string,
      playbookId: string,
      mode: "copy" | "move",
    ): Promise<void> => {
      if (!canSwitchPlay(editorStore.getSnapshot().localSave.phase)) return;
      const name =
        everyPlay.find((member) => member.playId === playId)?.name ??
        playbook.snapshot.members.find((member) => member.playId === playId)
          ?.name ??
        "The play";
      if (mode === "copy") {
        await runtime.copyPlayTo(playId, playbookId);
      } else {
        const inEditor = editorStore.getSnapshot().document.id === playId;
        await runtime.movePlayTo(playId, playbookId);
        if (inEditor) await takeUpBookPlay();
      }
      await playbook.refresh();
      await refreshShelf();
      setLibraryNotice(
        `${name} ${mode === "copy" ? "copied" : "moved"} to ${bookName(playbookId)}.`,
      );
    };

    /**
     * Names a Play from the Playbooks page. The Play in the editor is named
     * through the editor, as its name field would, so undo takes it back.
     */
    const renamePlay = async (playId: string, name: string): Promise<void> => {
      const named = name.trim();
      if (!named) return;
      if (editorStore.getSnapshot().document.id === playId) {
        await editorStore.applyCommand({ kind: "set-play-name", name: named });
      } else {
        await runtime.renamePlay(playId, named);
      }
      await playbook.refresh();
    };

    /** Saves the open book's install order, which its exports read in. */
    const reorderBook = async (order: readonly string[]): Promise<void> => {
      const book = await runtime.library.getPlaybook();
      if (!book) return;
      await runtime.library.savePlaybook({ ...book, playOrder: [...order] });
      await playbook.refresh();
    };

    /**
     * Saves a new, empty book under the name the Coach typed on the shelf and
     * opens it, so the next Play he starts goes into it.
     */
    const createBook = async (name: string): Promise<void> => {
      if (!canSwitchPlay(editorStore.getSnapshot().localSave.phase)) return;
      await openBook(await runtime.createPlaybook(name));
    };

    /** Renames the open book; the shelf and every Playbook filter follow. */
    const renameBook = async (name: string): Promise<void> => {
      await runtime.renamePlaybook(runtime.library.playbookId, name);
      await playbook.refresh();
      setRenamingBook(false);
    };

    /**
     * A new Play in a set, from the Formations page: a blank offensive Play of
     * the open book with the set put on the field, open in the editor. The
     * defensive twin puts a call on a blank defensive Play.
     */
    const startPlayIn = async (
      pick: { readonly formationId: string } | { readonly callId: string },
    ): Promise<void> => {
      if (!canSwitchPlay(editorStore.getSnapshot().localSave.phase)) return;
      if (interactionRef.current.drawing) {
        dispatchFieldRef.current({ type: "escape" });
      }
      const formation =
        "formationId" in pick
          ? allFormations.find(({ id }) => id === pick.formationId)
          : undefined;
      const call =
        "callId" in pick
          ? defensiveCalls.find(({ formation }) => formation.id === pick.callId)
          : undefined;
      if (!formation && !call) return;
      await createUntitledPlay(
        runtime.library,
        editorStore,
        formation ? "offense" : "defense",
        await openBookFieldProfile(),
      );
      const { command, result } = queueBuiltEdit(
        (document, createId) =>
          formation
            ? applyFormationCommand(document, formation, createId)
            : applyDefensiveCallCommand(document, call!, createId, {
                withAssignments: callAssignments,
              }),
        (built) => built.command,
        { broadcast: true },
      );
      const name = formation?.name ?? call!.formation.name;
      setToast({ name, text: "— a new play in it" });
      if (command) {
        focusInteraction({
          pick: {
            kind: "items",
            items: result.addedPlayerIds.map((id) => ({
              kind: "player" as const,
              id,
            })),
          },
          drawing: undefined,
        });
      }
      void playbook.refresh();
      goToView("Editor");
    };
    const openPlay = (playId: string) => {
      if (interactionRef.current.drawing) {
        dispatchFieldRef.current({ type: "escape" });
      }
      // A Play of another book opens its book first (ADR 0060).
      const book = everyPlay.find(
        (member) => member.playId === playId,
      )?.playbookId;
      void (async () => {
        if (book && book !== runtime.library.playbookId) {
          if (!(await openBook(book))) return;
        }
        await playbook.loadPlay(playId);
      })();
      goToView("Editor");
    };
    const inOpenBook = (member: PlaySearchProjection) =>
      member.playbookId === runtime.library.playbookId;
    // Deleting the Play a Concept is named for lets the Concept go too; its
    // versions stay, each its own Play (the library panel asks the same).
    const deletePlayPrompt = (playId: string) => {
      const member = playbook.snapshot.members.find(
        (entry) => entry.playId === playId,
      );
      const concept = playbook.snapshot.concepts.find(
        ({ id }) => id === member?.conceptId,
      );
      return concept && concept.name === member?.name
        ? "Its concept goes with it; the other versions stay as plays of their own. This can’t be undone."
        : "It will be removed from this Playbook. This can’t be undone.";
    };
    // The new shell's "Playbooks" draws the card grid; its "Game Plans"
    // still opens today's book page.
    const gamePlansPage =
      playbooksPage === "playbooks" && bookOpen && bookTab === "plans";
    // The new shell's "Game Plans" draws the plan, its packet and the Game
    // Day reader (W-000020).
    if (NextGamePlans && gamePlansPage) {
      return (
        <>
          <NextGamePlans
            formations={allFormations}
            library={runtime.library}
            onOpen={openPlay}
            playbooks={playbookSummaries}
            plays={everyPlay}
            presentation={presentation}
            render={renderDiagram}
            snapshot={playbook.snapshot}
            tabBar={header}
          />
          {overlay === "palette" ? paletteOverlay : null}
          {sharedOverlays}
        </>
      );
    }
    if (NextPlaybooks && !gamePlansPage) {
      // Several Plays move in one step, and one undo puts them all back
      // (W-000021). The Play in the editor leaves it as `transferPlay`'s does.
      const movePlays = async (playIds: readonly string[], target: string) => {
        if (!canSwitchPlay(editorStore.getSnapshot().localSave.phase)) {
          return undefined;
        }
        const open = editorStore.getSnapshot().document.id;
        const move = await runtime.movePlaysTo(playIds, target);
        if (move.moved.some(({ from }) => from === open)) {
          await takeUpBookPlay();
        }
        await playbook.refresh();
        await refreshShelf();
        return move;
      };
      const undoMove = async (move: PlayMove) => {
        await runtime.undoPlayMove(move);
        await playbook.refresh();
        await refreshShelf();
      };
      // Every shelved book's Concepts, read when the Concepts page asks.
      const loadConcepts = async () =>
        (
          await Promise.all(
            playbookSummaries.map(({ id }) =>
              runtime.repository.loadPlaybook(id),
            ),
          )
        ).flatMap((book) => book?.concepts ?? []);
      return (
        <>
          <NextPlaybooks
            calls={defensiveCalls}
            currentPlayId={editor.document.id}
            deletable={inOpenBook}
            deletePrompt={deletePlayPrompt}
            formations={allFormations}
            library={runtime.library}
            loadConcepts={loadConcepts}
            notice={libraryNotice}
            onCreateBook={async (name) => {
              if (!canSwitchPlay(editorStore.getSnapshot().localSave.phase)) {
                return undefined;
              }
              const id = await runtime.createPlaybook(name);
              return (await openBook(id)) ? id : undefined;
            }}
            onDelete={(playId) => playbook.removePlay(playId, true)}
            onMove={movePlays}
            onNewPlay={startPlay}
            onNoticeDone={() => setLibraryNotice(undefined)}
            onOpen={openPlay}
            onOpenBook={openBook}
            onPrint={() => actions.printPlaybook?.()}
            onRenamePlay={renamePlay}
            onReorder={reorderBook}
            onSort={(sort) =>
              playbook.rememberBrowser({ ...playbook.browserState, sort })
            }
            onShelfSort={(next) => {
              setShelfSort(next);
              void runtime.repository
                .setPreference({
                  key: SHELF_SORT_KEY,
                  value: next,
                  updatedAtMs: Date.now(),
                })
                .catch(() => undefined);
            }}
            onStartIn={(pick) => void startPlayIn(pick)}
            onTransfer={transferPlay}
            onUndoMove={undoMove}
            openPlaybookId={runtime.library.playbookId}
            playbooks={playbookSummaries}
            playOrder={playbook.snapshot.playbook.playOrder}
            plays={everyPlay.length > 0 ? everyPlay : playbook.snapshot.members}
            playTypes={playbook.snapshot.playbook.playTypes}
            presentation={presentation}
            savedFronts={coachFormations.length - coachSets.length}
            savedSets={coachSets.length}
            shelfActions={shelfActions}
            shelfSort={shelfSort}
            sort={playbook.browserState.sort}
            tabBar={header}
          />
          {overlay === "palette" ? paletteOverlay : null}
          {sharedOverlays}
        </>
      );
    }
    return (
      <div
        className={`chalk-shell view-playbooks${phoneWorkspace ? " phone-page" : ""}`}
      >
        {header}
        <main className="destination" aria-label="Playbooks">
          {/* One bar for the destination: which of its three pages, and
              New play where a Play is what the page lists. */}
          <div className="destination-bar">
            <nav className="destination-tabs" aria-label="Playbooks pages">
              {playbooksPages.map(({ id, label }) => (
                <button
                  aria-pressed={playbooksPage === id}
                  className={playbooksPage === id ? "active" : undefined}
                  key={id}
                  onClick={() => setPlaybooksPage(id)}
                  type="button"
                >
                  {label}
                </button>
              ))}
            </nav>
            {playbooksPage === "plays" ||
            (playbooksPage === "playbooks" &&
              bookOpen &&
              bookTab === "plays") ? (
              <NewPlayMenu
                actions={actions}
                buttonClassName="destination-new"
                onDismiss={() => setOpenMenu(null)}
                onToggle={() =>
                  setOpenMenu((current) =>
                    current === "newPage" ? null : "newPage",
                  )
                }
                open={openMenu === "newPage"}
              />
            ) : null}
          </div>
          {playbooksPage === "playbooks" ? (
            bookOpen ? (
              <>
                {/* The open book's own bar: its name, a way back to the
                    shelf, and its two pages. */}
                <div className="book-head">
                  <button
                    className="book-back"
                    onClick={() => {
                      setRenamingBook(false);
                      setBookOpen(false);
                    }}
                    title="All playbooks on this device"
                    type="button"
                  >
                    <span aria-hidden="true">‹</span> Playbooks
                  </button>
                  {renamingBook ? (
                    <PlaybookNameForm
                      field="playbook-name"
                      className="book-rename"
                      initial={playbook.snapshot.playbook.name}
                      label="Playbook name"
                      onCancel={() => setRenamingBook(false)}
                      onSave={renameBook}
                      placeholder="Name this playbook…"
                      taken={playbookSummaries
                        .filter(({ id }) => id !== runtime.library.playbookId)
                        .map(({ name }) => name)}
                    />
                  ) : (
                    <div className="book-title">
                      <strong>{playbook.snapshot.playbook.name}</strong>
                      <span>
                        {playbook.snapshot.members.length}{" "}
                        {playbook.snapshot.members.length === 1
                          ? "play"
                          : "plays"}
                      </span>
                      <button
                        aria-label={`Rename ${playbook.snapshot.playbook.name}`}
                        className="book-rename-open"
                        onClick={() => {
                          askToType("playbook-name");
                          setRenamingBook(true);
                        }}
                        type="button"
                      >
                        Rename
                      </button>
                    </div>
                  )}
                  <nav
                    aria-label="Book pages"
                    className="destination-tabs book-tabs"
                  >
                    <button
                      aria-pressed={bookTab === "plays"}
                      className={bookTab === "plays" ? "active" : undefined}
                      onClick={() => setBookTab("plays")}
                      type="button"
                    >
                      Plays
                    </button>
                    <button
                      aria-pressed={bookTab === "plans"}
                      className={bookTab === "plans" ? "active" : undefined}
                      onClick={() => setBookTab("plans")}
                      type="button"
                    >
                      Game plans
                    </button>
                  </nav>
                </div>
                {bookTab === "plays" ? (
                  <PlaybookBrowser
                    concepts={playbook.snapshot.concepts}
                    currentPlayId={editor.document.id}
                    deletePrompt={deletePlayPrompt}
                    embedded
                    filters="book"
                    formations={allFormations}
                    initial={playbook.browserState}
                    layoutChoice
                    library={runtime.library}
                    members={playbook.snapshot.members}
                    onClose={() => goToView("Editor")}
                    onDelete={(playId) => playbook.removePlay(playId, true)}
                    onOpen={openPlay}
                    onRemember={playbook.rememberBrowser}
                    onRename={renamePlay}
                    onReorder={(order) => void reorderBook(order)}
                    onStartPlay={startPlay}
                    onTransfer={(playId, target, mode) =>
                      void transferPlay(playId, target, mode)
                    }
                    pageScroll={phoneWorkspace}
                    playbooks={playbookSummaries}
                    playOrder={playbook.snapshot.playbook.playOrder}
                    playTypes={playbook.snapshot.playbook.playTypes}
                    presentation={presentation}
                  />
                ) : (
                  <GamePlansWorkspace
                    embedded
                    everyPlay={everyPlay}
                    formations={allFormations}
                    library={runtime.library}
                    onClose={() => goToView("Editor")}
                    onOpenPlay={openPlay}
                    playbooks={playbookSummaries}
                    render={renderDiagram}
                    snapshot={playbook.snapshot}
                  />
                )}
              </>
            ) : (
              <PlaybooksShelf
                actions={shelfActions}
                currentPlaybookId={runtime.library.playbookId}
                onCreate={createBook}
                onOpen={(id) => void openBook(id)}
                onSort={(next) => {
                  setShelfSort(next);
                  void runtime.repository
                    .setPreference({
                      key: SHELF_SORT_KEY,
                      value: next,
                      updatedAtMs: Date.now(),
                    })
                    .catch(() => undefined);
                }}
                playbooks={playbookSummaries}
                savedFronts={coachFormations.length - coachSets.length}
                savedSets={coachSets.length}
                sort={shelfSort}
              />
            )
          ) : playbooksPage === "formations" ? (
            <FormationsPage
              calls={defensiveCalls}
              favoriteCallIds={favoriteCallIds}
              favoriteFormationIds={favoriteFormationIds}
              formations={allFormations}
              members={playbook.snapshot.members}
              onRemove={removeCoachFormation}
              onShowPlays={(formationId) => {
                setPlaysPreset({ formationId, key: Date.now() });
                setPlaybooksPage("plays");
              }}
              onStartPlay={(formationId) => void startPlayIn({ formationId })}
              onStartCallPlay={(callId) => void startPlayIn({ callId })}
              onToggleFavoriteCall={toggleFavoriteCall}
              onToggleFavoriteFormation={toggleFavoriteFormation}
              playbooks={playbookSummaries}
            />
          ) : (
            <PlaybookBrowser
              concepts={playbook.snapshot.concepts}
              currentPlayId={editor.document.id}
              deletePrompt={deletePlayPrompt}
              embedded
              filters="library"
              formations={allFormations}
              initial={playbook.browserState}
              initialFilters={
                playsPreset ? { formationId: playsPreset.formationId } : {}
              }
              deletable={inOpenBook}
              key={playsPreset?.key ?? 0}
              layoutChoice
              library={runtime.library}
              members={
                everyPlay.length > 0 ? everyPlay : playbook.snapshot.members
              }
              onClose={() => goToView("Editor")}
              onDelete={(playId) => playbook.removePlay(playId, true)}
              onOpen={openPlay}
              onRemember={playbook.rememberBrowser}
              onRename={renamePlay}
              onTransfer={(playId, target, mode) =>
                void transferPlay(playId, target, mode)
              }
              pageScroll={phoneWorkspace}
              playbooks={playbookSummaries}
              playTypes={playbook.snapshot.playbook.playTypes}
              presentation={presentation}
            />
          )}
          {libraryNotice ? (
            <div className="destination-notice">
              <span role="status">{libraryNotice}</span>
              <button
                aria-label="Dismiss"
                onClick={() => setLibraryNotice(undefined)}
                type="button"
              >
                ×
              </button>
            </div>
          ) : null}
        </main>
        {overlay === "palette" ? paletteOverlay : null}
        {sharedOverlays}
      </div>
    );
  }

  if (activeView === "Tips") {
    const applyTip = (tip: DefensiveTip) => {
      runPanelEdit(
        (before, createId) => {
          let next = before;
          for (const adjustment of tip.adjustments ?? []) {
            const command = defensiveAdjustmentCommand(
              next,
              undefined,
              adjustment,
              createId,
            );
            if (command) next = applyPlayCommand(next, command);
          }
          const command = diffPlayDocuments(before, next, tip.title);
          return command.commands.length ? command : undefined;
        },
        { pick: { kind: "items", items: [] }, drawing: undefined },
      );
      goToView("Editor");
      setToast({
        name: tip.title,
        text: "— setup applied; review the assignments",
      });
    };
    return (
      <div
        className={`chalk-shell view-tips${phoneWorkspace ? " phone-tips" : ""}`}
      >
        {header}
        <TipsPage
          canApply={editor.document.players.some(
            (man) => man.unit === "defense",
          )}
          onApply={applyTip}
          onOpenAdjustments={() => {
            goToView("Editor");
            setDefenseAdjustmentScope([]);
          }}
        />
        {overlay === "palette" ? paletteOverlay : null}
        {sharedOverlays}
      </div>
    );
  }

  /**
   * The drawing tools. On a desktop they head the one left column, the
   * sidebar, and head a narrow rail beside its icons when it folds (⌥3); a tablet's
   * sidebar is a drawer, so its tools keep a rail of their own, and a phone's
   * are the row along the field's foot.
   */
  const railSetButton = (
    <button
      // The set for an offensive play, the call for a defensive one: the
      // same browser the sidebar's Formation row opens.
      aria-label={railSetName}
      className="rail-formation rail-unit"
      onClick={defensePlay ? openDefenses : openFormations}
      title={railSetName}
      type="button"
    >
      <UnitLetter unit={playUnit} />
    </button>
  );
  const toolsInSidebar = !sidebarFloats;
  // Beside the sidebar the Shadow row is the shadow's one home (ADR 0088);
  // a tablet's drawer rail and the phone's tool row keep a button for it.
  const railShadowButton = toolsInSidebar ? null : shadowCount === 0 ? (
    // Nobody to show yet: the button puts the other unit on, in the
    // browser for its side, and is a toggle once it is there.
    <button
      aria-label={railShadowAddName}
      className="rail-shadow rail-shadow-add"
      onClick={defensePlay ? openFormations : openDefenses}
      title={railShadowAddName}
      type="button"
    >
      <UnitLetter off shadow unit={shadowUnit} />
    </button>
  ) : (
    <button
      // The other unit under the play, shown or hidden (ADR 0053).
      // Pressed means it is on the field; it stays in the play either way.
      aria-label={`${shadowName} — H`}
      aria-pressed={shadowOnField}
      className="rail-shadow"
      onClick={toggleShadow}
      title={`${shadowName} on / off — H`}
      type="button"
    >
      <UnitLetter off={!shadowOnField} shadow unit={shadowUnit} />
    </button>
  );
  /** Folded (⌥3) with the tools out: the rail of tools and sidebar icons. */
  const sidebarFolded = toolsInSidebar && !sidebarOpen && railOpen;
  const [formationRow, ballRow, shadowRow] = sidebarThisPlay;
  const nextSidebar =
    nextField && sidebarOpen && formationRow && ballRow && shadowRow ? (
      <ChromeSlot
        draw={nextChrome.sidebar}
        parts={{
          playbookName: playbook.snapshot.playbook.name,
          playType: playTypeRow,
          onField: [formationRow, shadowRow, ballRow],
          library: sidebarFoldRows.find(({ id }) => id === "library")!,
          layers: fieldLayers,
          toggleLayer: toggleFieldLayer,
          fieldProfile: editor.document.fieldProfile.name,
          open: sidebarPopover,
          onOpen: setSidebarPopover,
          fold: () => setSidebarOpen(false),
          drawer: sidebarFloats,
          ...(nextPhone ? { openPlays: tabBarParts } : {}),
          settings: (tab) => {
            setSidebarPopover(null);
            if (tab) setSettingsTab(tab);
            setOverlay("settings");
          },
          actions,
        }}
      />
    ) : null;
  const railTools = (
    <>
      {/* How the pointer meets the field (ADR 0079), then what goes on
          the field, then what comes off it, then the selection (ADR
          0077). Each is one press from a blank canvas: the set, the
          other unit under it, a note. On a phone the pair leads the
          row in its own well, so it needs no rule after it (ADR 0085). */}
      {pointerPair}
      {phoneWorkspace ? null : (
        <span aria-hidden="true" className="rail-divider" />
      )}
      {/* The two sides of the ball, O above D wherever the play stands:
          the solid letter on its tile is the side the play is drawn for,
          the outlined one the shadow it is drawn against. */}
      {defensePlay ? (
        <>
          {railShadowButton}
          {railSetButton}
        </>
      ) : (
        <>
          {railSetButton}
          {railShadowButton}
        </>
      )}
      <button
        aria-label={railCallName}
        className="rail-call"
        disabled={!railCallReady}
        onClick={() => openPresets(railCallGroup)}
        title={
          railCallReady
            ? railCallName
            : defensePlay
              ? "Put the defense on first — a coverage is called for the men who drop"
              : "Put a formation on first — a concept is drawn for the men in the set"
        }
        type="button"
      >
        <ChalkToolbarIcon glyph="concept" />
      </button>
      {tools.map((tool) => (
        // Text is the one tool left here (ADR 0052): a note goes on
        // the grass, so it needs a tool; a line goes on a man, so it
        // starts from him. A second press puts the tool down again.
        <button
          className={activeTool === tool.id ? "active" : ""}
          key={tool.id}
          onClick={() =>
            selectTool(activeTool === tool.id ? "select" : tool.id)
          }
          title={`${tool.label} — ${tool.shortcut}`}
          aria-label={`${tool.label} — ${tool.shortcut}`}
          aria-pressed={activeTool === tool.id}
        >
          {tool.id === "text" ? (
            <ChalkToolbarIcon glyph="add-text" />
          ) : (
            <RailIcon glyph={tool.id} />
          )}
        </button>
      ))}
      {phoneWorkspace && !nextPhone && interaction.drawing ? (
        // A route on a phone ends here; there is no Enter key and a
        // double tap is not a thing a Coach should have to know. It
        // says "route" for every kind of line, as the phone specs do.
        <button
          aria-label="Finish the route — ⏎"
          className="rail-finish"
          onClick={() => dispatchField({ type: "finish-drawing" })}
          title="Finish the route — ⏎"
          type="button"
        >
          <ChalkToolbarIcon glyph="finish-route" />
        </button>
      ) : null}
      <span aria-hidden="true" className="rail-divider" />
      <button
        // Every line off the field at once — routes, motions, blocks,
        // drops and blitzes — with the men left standing, so the next
        // concept is drawn from the same formation. Nothing to wipe
        // leaves it disabled; ⌘Z brings the lines back.
        aria-label="Clear every line"
        className="rail-clear"
        disabled={!erasures.lines}
        onClick={clearAction("lines")}
        title="Clear every route, block and drop — the men stay where they are"
        type="button"
      >
        <ChalkToolbarIcon glyph="clear-lines" />
      </button>
      <button
        // Every man off the field, on both sides, with his lines; the
        // notes stay. The canvas is blank for the next set, and ⌘Z
        // puts them all back.
        aria-label="Clear every player"
        className="rail-clear rail-clear-players"
        disabled={!erasures.players}
        onClick={clearAction("players")}
        title="Clear every player — his routes go with him, notes stay"
        type="button"
      >
        <ChalkToolbarIcon glyph="clear-players" />
      </button>
      <span className="rail-spacer" />
      <button
        aria-label="Delete selection — ⌫"
        className="rail-trash"
        disabled={selection.length === 0 && !interaction.drawing}
        onClick={() => dispatchField({ type: "delete" })}
        title="Delete selection — ⌫"
        type="button"
      >
        <ChalkToolbarIcon glyph="delete-selection" />
      </button>
    </>
  );

  /** What is picked out, in the inspector's own panel or a phone's sheet. */
  const inspectorLabelEditor =
    selectedPath?.kind === "motion" ? (
      <MotionInspector
        assignment={routeCoaching(selectedPath).assignment}
        atSnap={motionAtSnap(selectedPath)}
        bare={phoneWorkspace}
        note={routeCoaching(selectedPath).coachingNote}
        onAssignment={(value) =>
          editRouteCoaching(selectedPath.id, "assignment", value)
        }
        onAssignmentCommitted={() => {
          editorStore.endCoalescing();
          setCoachingDraft((draft) =>
            draft?.field === "assignment" ? undefined : draft,
          );
        }}
        onAtSnap={(atSnap) => {
          putInspectorAway();
          queueEdit((document) =>
            setMotionAtSnapCommand(document, selectedPath.id, atSnap),
          );
        }}
        onDelete={() => dispatchField({ type: "delete", whole: true })}
        backLabel={backLabel}
        onDeselect={stepBack}
        onNote={(value) =>
          editRouteCoaching(selectedPath.id, "coachingNote", value)
        }
        onNoteCommitted={() => {
          editorStore.endCoalescing();
          setCoachingDraft((draft) =>
            draft?.field === "coachingNote" ? undefined : draft,
          );
        }}
        onType={(key) => {
          putInspectorAway();
          queueEdit((document, createId) =>
            applyMotionCallCommand(document, selectedPath.playerId, key, () =>
              createId("path"),
            ),
          );
        }}
        ownerLetter={selectedLineOwner?.label.trim() || selectedLineMark}
        scopeBadge={playbook.scopeBadge}
        type={selectedPath.preset}
      />
    ) : selectedPath ? (
      <RoutePanel
        bare={phoneWorkspace}
        forks={
          !selectedLineOwner ||
          !isQuarterback(editor.document, selectedLineOwner)
        }
        lineTitle={selectedLineTitle}
        ownerLetter={selectedLineOwner?.label.trim() || selectedLineMark}
        onToggle={toggleDisclosure}
        open={chrome.open}
        branchIndex={pickedPart.branch}
        coaching={routeCoaching(selectedPath)}
        scopeBadge={playbook.scopeBadge}
        nodeIndex={pickedPart.node}
        onAddChoice={() =>
          runPanelEdit(
            (document) =>
              addRouteChoiceCommand(
                document,
                selectedPath.id,
                pickedPart.node,
                fieldDepthWindow(scene.viewport),
              ),
            {
              // The Coach lands on the fork he just made, the way
              // the original narrows to it.
              pick: {
                kind: "choice",
                pathId: selectedPath.id,
                branch: selectedPath.branches.length,
              },
            },
          )
        }
        onCoaching={(field, value) =>
          editRouteCoaching(selectedPath.id, field, value)
        }
        onCoachingCommitted={(field) => {
          editorStore.endCoalescing();
          // Only the field being left lets go of the draft. A blur
          // can arrive after the Coach has already moved on and
          // typed into the next field — and clearing it then would
          // wipe what he has just written out from under him.
          setCoachingDraft((draft) =>
            draft?.field === field ? undefined : draft,
          );
        }}
        onDelete={() => dispatchField({ type: "delete", whole: true })}
        backLabel={backLabel}
        onDeselect={stepBack}
        onFlip={() =>
          queueEdit((document) => flipRouteCommand(document, selectedPath.id))
        }
        onRemoveChoice={() => {
          const branch = pickedPart.branch;
          if (branch === undefined) return;
          runPanelEdit(
            (document) =>
              removeRouteChoiceCommand(document, selectedPath.id, branch),
            {
              pick: {
                kind: "items",
                items: [{ kind: "path", id: selectedPath.id }],
              },
            },
          );
        }}
        onKind={(kind) => {
          putInspectorAway();
          queueEdit((document) =>
            setRouteKindCommand(document, selectedPath.id, kind),
          );
        }}
        onStraighten={() =>
          queueEdit((document) =>
            straightenRouteCommand(document, selectedPath.id, {
              branchIndex: pickedPart.branch,
            }),
          )
        }
        onStyle={(style) => {
          putInspectorAway();
          queueEdit((document) =>
            setRouteStyleCommand(
              document,
              selectedPath.id,
              {
                branchIndex: pickedPart.branch,
                segmentIndex: pickedPart.segment,
              },
              style,
            ),
          );
        }}
        onTiming={(field, value) =>
          editRouteTiming(selectedPath.id, field, value)
        }
        onTimingCommitted={(field) => {
          editorStore.endCoalescing();
          setTimingDraft((draft) =>
            draft?.field === field ? undefined : draft,
          );
        }}
        path={selectedPath}
        segmentIndex={pickedPart.segment}
        timing={routeTiming(selectedPath)}
        kinds={lineKindChoices(editor.document, selectedPath)}
        quickCalls={
          selectedPath.kind === "route" && selectedLineOwner
            ? {
                // The quarterback is given his throws and runs, as
                // in his own panel; anyone else the route tree.
                groups: isQuarterback(editor.document, selectedLineOwner)
                  ? [
                      {
                        heading: "Quick pass calls",
                        calls: quarterbackPassCalls,
                      },
                      {
                        heading: "Quick run calls",
                        calls: quarterbackRunCalls,
                      },
                    ]
                  : [
                      {
                        heading: "Quick routes",
                        calls: routePresetNames,
                        columns: 3,
                      },
                    ],
                onApply: (key) => runLinePreset(selectedPath.id, key),
              }
            : redrawGroup
              ? {
                  groups: [redrawGroup],
                  onApply: (key) => runLinePreset(selectedPath.id, key),
                }
              : undefined
        }
        next={{
          ...panelEdits,
          document: editor.document,
          ...(selectedLineOwner ? { owner: selectedLineOwner } : {}),
          lines: selectedLineOwner ? playerLines(selectedLineOwner) : [],
          onSelectLine: (pathId) =>
            focusInteraction({
              pick: {
                kind: "items",
                items: [{ kind: "path", id: pathId }],
              },
            }),
          onDraw: (kind) => {
            if (selectedLineOwner) startDrawingFrom(selectedLineOwner.id, kind);
          },
        }}
      />
    ) : inspectedPlayer ? (
      <PlayerPanel
        bare={phoneWorkspace}
        coverage={playerCoverage(inspectedPlayer)}
        onCover={(receiverId) => {
          setCoverPick(undefined);
          putInspectorAway();
          queueEdit((document) =>
            coverReceiverCommand(document, inspectedPlayer.id, receiverId),
          );
        }}
        onPickCover={() => startCoverPick(inspectedPlayer.id)}
        pickingCover={coverPick === inspectedPlayer.id}
        quarterback={isQuarterback(editor.document, inspectedPlayer)}
        role={selectedRosterRow?.role ?? ""}
        mark={selectedRosterRow?.mark}
        onToggle={toggleDisclosure}
        open={chrome.open}
        activePresets={playerPresets(inspectedPlayer)}
        assignmentCalls={selectedAssignmentOffer?.own ?? []}
        otherAssignmentCalls={selectedAssignmentOffer?.other ?? []}
        scopeBadge={playbook.scopeBadge}
        lines={playerLines(inspectedPlayer)}
        onApplyPreset={runLinePreset}
        onHoverLine={hoverLine}
        onAddMotion={(key) => {
          putInspectorAway();
          runPanelEdit(
            (document, createId) =>
              applyMotionCallCommand(document, inspectedPlayer.id, key, () =>
                createId("path"),
              ),
            // He stays picked, the way a quick route leaves him:
            // the row that names his motion takes the buttons'
            // place, and his route is still his to give.
            {},
          );
        }}
        onAddAlternate={() => {
          const id = createStableId("path");
          runPanelEdit(
            (document) =>
              addAlternateRouteCommand(document, inspectedPlayer.id, () => id),
            // The new stem is his to shape, so he lands on it.
            {
              pick: {
                kind: "items",
                items: [{ kind: "path", id }],
              },
            },
          );
        }}
        onAppearance={(appearance) => {
          putInspectorAway();
          queueEdit((document) =>
            setPlayerCommand(document, inspectedPlayer.id, appearance),
          );
        }}
        freeDraw={freeDraw}
        backLabel={backLabel}
        onDeselect={stepBack}
        onDraw={(kind) => startDrawingFrom(inspectedPlayer.id, kind)}
        onFreeDraw={setFreeDrawing}
        onFlip={() =>
          queueEdit((document) =>
            flipPlayerLinesCommand(document, inspectedPlayer.id),
          )
        }
        onQuickCall={runQuickCall}
        onRemoveLine={(pathId) =>
          queueEdit((document) =>
            // A motion taken off him puts his routes back on his
            // stance, the way deleting it on the field does.
            document.paths.find(({ id }) => id === pathId)?.kind === "motion"
              ? buildDeleteCommand(document, [{ kind: "path", id: pathId }])
              : deletePathsCommand(document, [pathId]),
          )
        }
        onSelectLine={(pathId) =>
          focusInteraction({
            pick: {
              kind: "items",
              items: [{ kind: "path", id: pathId }],
            },
          })
        }
        onText={(field, value) => {
          setPlayerDraft({
            playerId: inspectedPlayer.id,
            field,
            value,
          });
          void editorStore
            .applyEdit(
              (current) =>
                setPlayerCommand(current, inspectedPlayer.id, {
                  [field]: value,
                }),
              // Keystrokes merge into one undo entry until he leaves
              // the field, the way a note's text does (ADR 0012).
              { coalesce: true },
            )
            .catch(() => undefined);
        }}
        onTextCommitted={(field) => {
          editorStore.endCoalescing();
          // As with the coaching fields: a blur that arrives after
          // he has moved on must not clear the draft of the field
          // he moved on to.
          setPlayerDraft((draft) =>
            draft?.field === field ? undefined : draft,
          );
        }}
        player={inspectedPlayer}
        text={playerText(inspectedPlayer)}
        next={{
          ...panelEdits,
          document: editor.document,
          ...(interaction.drawing ? { drawing: interaction.drawing.kind } : {}),
          ...(editor.document.players.some((man) => man.unit === "defense")
            ? {
                adjustDefense: () =>
                  setDefenseAdjustmentScope(
                    inspectedPlayer.unit === "defense"
                      ? [inspectedPlayer.id]
                      : [],
                  ),
              }
            : {}),
        }}
      />
    ) : selectedLabel ? (
      <LabelInspector
        bare={phoneWorkspace}
        label={selectedLabel}
        onAppearance={(appearance) => {
          putInspectorAway();
          queueEdit((document) =>
            setLabelAppearanceCommand(document, selectedLabel.id, appearance),
          );
        }}
        onDelete={() => dispatchField({ type: "delete" })}
        backLabel={backLabel}
        onDeselect={stepBack}
        onRole={(role) => {
          putInspectorAway();
          queueEdit((document) =>
            applyLabelRoleCommand(document, selectedLabel.id, role),
          );
        }}
        onText={(text) => {
          setLabelTextDraft({ id: selectedLabel.id, text });
          void editorStore
            .applyEdit(
              (current) => setLabelTextCommand(current, selectedLabel.id, text),
              // Consecutive keystrokes merge into one undo entry
              // until the Coach leaves the field (ADR 0012).
              { coalesce: true },
            )
            .catch(() => undefined);
        }}
        onTextCommitted={() => {
          editorStore.endCoalescing();
          setLabelTextDraft(undefined);
        }}
        text={
          labelTextDraft?.id === selectedLabel.id
            ? labelTextDraft.text
            : selectedLabel.text
        }
      />
    ) : groupPicked && nextPanels ? (
      <nextPanels.group
        adjustDefense={(ids) => setDefenseAdjustmentScope(ids)}
        document={editor.document}
        {...panelEdits}
        selection={selection}
      />
    ) : undefined;
  const inspectorDefense =
    // The new shell's panels carry their own way in (W-000015).
    !(nextPanels && (inspectedPlayer || groupPicked)) &&
    editor.document.players.some((man) => man.unit === "defense") ? (
      <section className="inspector-section">
        <button
          className="wide-picker"
          type="button"
          // A lone defender's panel opens them on him, the way two
          // or more picked open them from the selection's bar;
          // the dialog widens to the whole defense from there.
          onClick={() =>
            setDefenseAdjustmentScope(
              selectedPlayer?.unit === "defense" ? [selectedPlayer.id] : [],
            )
          }
        >
          Defensive adjustments <span aria-hidden="true">›</span>
        </button>
      </section>
    ) : undefined;
  /** The calls the Play makes, as the sheet's head names them. */
  const sheetCalls = (
    editor.document.unit === "defense"
      ? unitCallRows.map(({ current }) => current)
      : [currentConcept, currentLineCall]
  )
    .filter(Boolean)
    .join(" · ");
  const drawingRow = interaction.drawing
    ? roster.rows.find(
        ({ player }) => player.id === interaction.drawing?.playerId,
      )
    : undefined;
  /** A phone's sheet in the new shell (W-000018, boards 11, 12, 17 and 44). */
  const phoneSheetBody =
    inspectorLabelEditor && selectedThing ? (
      <>
        {inspectorDefense}
        {inspectorLabelEditor}
      </>
    ) : undefined;
  const phoneSheetParts: Parameters<
    NonNullable<NonNullable<typeof nextChrome>["phoneSheet"]>
  >[0] = {
    ref: inspectorRef,
    height: sheetSnap === "full" ? (phoneSheetBody ? "man" : "all") : sheetSnap,
    onHeight: (height) => setSheetSnap(height === "man" ? "full" : height),
    ...(interaction.drawing
      ? {
          drawing: {
            mark: drawingRow?.mark ?? "",
            role: drawingRow?.role ?? "Player",
            noun: drawingNoun(interaction.drawing.kind),
          },
        }
      : {}),
    rows: roster.rows.map(({ player, mark, role, summary }) => ({
      id: player.id,
      mark,
      role,
      ...(summary === undefined ? {} : { summary }),
    })),
    assigned: roster.assigned,
    total: roster.total,
    calls: sheetCalls,
    ...(selectedThing?.kind === "player" && selectedThing.row
      ? { selectedId: selectedThing.row.player.id }
      : {}),
    onSelectPlayer: selectRosterPlayer,
    ...(editor.document.unit === "defense" && unitCallRows.length > 0
      ? {
          unitCalls: unitCallRows.map((row) => ({
            id: row.group,
            label: row.label,
            value: row.current ?? row.empty,
            title: row.title,
            disabled: row.disabled ?? false,
            onOpen: () => openPresets(row.group),
          })),
        }
      : {}),
    ...(selectedThing
      ? {
          picked:
            selectedThing.kind === "player"
              ? {
                  ...(selectedThing.row
                    ? { mark: selectedThing.row.mark }
                    : {}),
                  title: selectedThing.row?.role ?? "Player",
                }
              : selectedThing.kind === "path"
                ? { title: selectedThing.name }
                : { title: "Text" },
        }
      : {}),
    ...(phoneSheetBody ? { body: phoneSheetBody } : {}),
    onBack: () => {
      dispatchField({ type: "escape" });
      setSheetSnap("all");
    },
  };

  return (
    <div
      className={`chalk-shell${phoneWorkspace ? " phone-workspace" : ""}${tabBar || nextChrome ? " next-shell" : ""}${nextFrame ? " next-desktop" : ""}${nextPhone ? " next-phone" : ""}`}
    >
      {nextPhone && nextChrome.phoneBar ? (
        <ChromeSlot
          draw={nextChrome.phoneBar}
          parts={{ ...tabBarParts, openDrawer: () => setSidebarOpen(true) }}
        />
      ) : (
        (tabBar ?? header)
      )}
      {nextFrame && nextChrome.empty ? (
        <ChromeSlot draw={nextChrome.empty} parts={tabBarParts} />
      ) : (
        <div className="workspace">
          {quickTray}
          {nextFrame ? (
            <>
              {nextSidebar && sidebarFloats ? (
                // Upright on an iPad the sidebar is a drawer over the field
                // (W-000017); a tap past it puts it away.
                <button
                  aria-label="Close the sidebar"
                  className="sidebar-scrim"
                  onClick={() => setSidebarOpen(false)}
                  type="button"
                />
              ) : null}
              {nextSidebar}
              {/* Focus mode leaves the field alone (board 26). */}
              {focused ? null : (
                <ChromeSlot
                  draw={nextChrome.rail}
                  parts={{
                    tools: railTools,
                    ...(nextTablet
                      ? { openSidebar: () => setSidebarOpen(true) }
                      : {}),
                  }}
                />
              )}
            </>
          ) : (
            <>
              {sidebarOpen && sidebarFloats ? (
                <button
                  aria-label="Close the sidebar"
                  className="sidebar-scrim"
                  onClick={() => setSidebarOpen(false)}
                  type="button"
                />
              ) : null}
              {nextPhone ? (
                nextSidebar
              ) : sidebarOpen || sidebarFolded ? (
                // Folded on a desktop, it stays one narrow rail of the tools and
                // the sidebar's own icons, each still one press from its control.
                <>
                  {sidebar(
                    toolsInSidebar && railOpen ? (
                      <nav
                        aria-label="Drawing tools"
                        className={`tool-rail${sidebarFolded ? "" : " sidebar-tools"}`}
                      >
                        {railTools}
                      </nav>
                    ) : undefined,
                    sidebarFolded,
                  )}
                </>
              ) : phoneWorkspace ? null : (
                <button
                  className="sidebar-stub"
                  onClick={() => setSidebarOpen(true)}
                  title="Show the sidebar — ⌥3"
                  type="button"
                >
                  Sidebar
                </button>
              )}
              {toolsInSidebar ? null : railOpen ? (
                <nav className="tool-rail" aria-label="Drawing tools">
                  {railTools}
                  <button
                    aria-label="Hide the tools"
                    className="rail-collapse"
                    onClick={() => setRailOpen(false)}
                    title="Hide the tools — ⌥2"
                    type="button"
                  >
                    ‹
                  </button>
                </nav>
              ) : (
                <button
                  className="rail-stub"
                  onClick={() => setRailOpen(true)}
                  title="Show the tools — ⌥2"
                  type="button"
                >
                  Tools
                </button>
              )}
            </>
          )}
          <main className="editor-stage">
            {lifecycle ? (
              <LifecycleNotices
                lifecycle={lifecycle}
                saving={editor.localSave.phase === "saving"}
              />
            ) : null}
            <DeviceNotices
              onDismissRecovery={() => setRecoveryDismissed(true)}
              onReleaseStorage={releaseStorage}
              recovery={recoveryDismissed ? undefined : runtime.recovery}
              storage={storage}
            />
            <div
              className="field-wrap"
              data-busy={playbook.busy ? "true" : undefined}
              data-drawing={interaction.drawing ? "true" : undefined}
              data-tool={activeTool}
              onPointerDown={
                nextPhone
                  ? (event) => {
                      // Zoomed in on a phone, the field draws past its own
                      // box onto the card, and WebKit gives a press there to
                      // the card, not to the man drawn under it. The field
                      // finds what was pressed by where, so it takes the
                      // press as its own.
                      if (event.target === event.currentTarget)
                        onFieldPointerDown(event);
                    }
                  : undefined
              }
            >
              {nextField && interaction.drawing && nextPanels ? (
                // While a line is in hand the chip says whose (board 24).
                <div
                  className="next-line-chip"
                  data-unit={editor.document.unit}
                >
                  <span aria-hidden="true" className="next-line-chip-dot" />
                  <span>
                    Drawing a {drawingNoun(interaction.drawing.kind)} for{" "}
                    {selectedRosterRow?.mark ||
                      inspectedPlayer?.label.trim() ||
                      "him"}
                  </span>
                </div>
              ) : nextField && formationStatus ? (
                // The new shell's line chip (board 02): the set on the
                // field and the count on the line, in the field's corner,
                // while nothing is picked (board 11 draws none over a pick).
                <div
                  className="next-line-chip"
                  data-illegal={lineCount?.legal === false ? "true" : undefined}
                  data-unit={editor.document.unit}
                >
                  <span aria-hidden="true" className="next-line-chip-dot" />
                  <span data-formation-status>{formationStatus}</span>
                  {lineStatus ? (
                    <span>
                      ·{" "}
                      <span
                        data-line-status={
                          lineCount?.legal ? "legal" : "illegal"
                        }
                        title={[
                          "Men on the line of scrimmage and in the backfield — no more than four backs, and only the end man on the line can catch a pass",
                          ...(lineCount
                            ? lineFaultWords(lineCount, editor.document.players)
                            : []),
                        ].join("\n")}
                      >
                        {lineStatus}
                      </span>
                    </span>
                  ) : null}
                </div>
              ) : null}
              {nextField && !phoneWorkspace && cameraNote ? (
                // The new shell has no status bar; the camera's notes sit
                // under the line chip.
                <p className="next-field-note">{cameraNote}</p>
              ) : null}
              <ScopeBar
                badge={playbook.scopeBadge}
                busy={playbook.busy}
                conceptName={playbook.conceptName}
                offer={playbook.offer}
                onAccept={playbook.acceptOffer}
                onDismiss={playbook.dropOffer}
                onJustThis={() => playbook.setScope("play")}
              />
              {!picking && !interaction.drawing ? (
                <SelectionToolbar
                  onAdjustDefense={(ids) => setDefenseAdjustmentScope(ids)}
                  document={editor.document}
                  selection={selection}
                  onEdit={(build) => runPanelEdit(build, {})}
                />
              ) : null}
              {picking ? (
                // The pick is over the field, where the Coach is looking for
                // the man: what it is waiting for, and the way out of it.
                <div
                  aria-label="Picking his man"
                  className="drawing-bar cover-pick-bar"
                  role="group"
                >
                  <span>
                    Cover who? Tap the receiver {picking.label.trim() || "he"}{" "}
                    should cover
                  </span>
                  <button
                    aria-label="Stop picking — esc"
                    onClick={() => setCoverPick(undefined)}
                    title="Stop picking — esc"
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              ) : null}
              {interaction.drawing && nextField && nextChrome.drawingCapsule ? (
                <ChromeSlot
                  draw={nextChrome.drawingCapsule}
                  parts={{
                    kind: interaction.drawing.kind,
                    noun: drawingNoun(interaction.drawing.kind),
                    breaks: Math.max(0, interaction.drawing.points.length - 1),
                    freeDraw: interaction.drawing.mode === "free",
                    setFreeDraw: setFreeDrawing,
                    finish: () => dispatchField({ type: "finish-drawing" }),
                    cancel: () => dispatchField({ type: "escape" }),
                  }}
                />
              ) : interaction.drawing && !phoneWorkspace ? (
                // A line in hand has its controls over the field, where the
                // pointer already is: Done ends it without a double click or a
                // reach for the keyboard, and the way it is drawn can change
                // mid-line. A phone keeps Done in its tool row instead.
                <div
                  aria-label={`${drawingNoun(interaction.drawing.kind, true)} in hand`}
                  className="drawing-bar"
                  role="group"
                >
                  <span>
                    Drawing his {drawingNoun(interaction.drawing.kind)}
                  </span>
                  <div
                    aria-label="How the line is drawn"
                    className="drawing-bar-mode"
                    role="group"
                  >
                    <button
                      aria-pressed={interaction.drawing.mode === "breaks"}
                      onClick={() => setFreeDrawing(false)}
                      title="Click each break; hold a press to bend the line behind it"
                      type="button"
                    >
                      Breaks
                    </button>
                    <button
                      aria-pressed={interaction.drawing.mode === "free"}
                      onClick={() => setFreeDrawing(true)}
                      title="Trace the line with the pointer held down; lifting finishes it"
                      type="button"
                    >
                      Free draw
                    </button>
                  </div>
                  <button
                    aria-label="Finish the route — ⏎"
                    className="primary"
                    onClick={() => dispatchField({ type: "finish-drawing" })}
                    title="Finish the route — ⏎"
                    type="button"
                  >
                    Done
                  </button>
                  <button
                    aria-label="Cancel the route — esc"
                    onClick={() => dispatchField({ type: "escape" })}
                    title="Cancel the route — esc"
                    type="button"
                  >
                    Cancel
                  </button>
                </div>
              ) : null}
              <FieldDiagram
                camera={camera}
                livePreviewRef={livePreviewRef}
                onWheel={onFieldWheel}
                onContextMenu={onFieldContextMenu}
                onPointerCancel={onFieldPointerCancel}
                onPointerDown={onFieldPointerDown}
                onPointerMove={onFieldPointerMove}
                onPointerUp={onFieldPointerUp}
                onDoubleClick={onFieldDoubleClick}
                onHoverPlayer={setHoveredPlayerId}
                onStartRoute={(playerId, event) => {
                  // The dot goes as the route starts, and the leave its man
                  // would have had goes with it. Without this he keeps
                  // offering it after the Coach has tapped away.
                  setHoveredPlayerId(undefined);
                  dispatchField({
                    type: "start-route",
                    playerId,
                    input: fieldPointerInput(event),
                    mode: drawingMode,
                  });
                  flushLivePaint();
                }}
                overlay={
                  <FieldLiveOverlay
                    document={editor.document}
                    formations={previewFormations}
                    getZoom={() => fieldWidthPx / cameraRef.current.width}
                    onHandleDown={onHandleDown}
                    precise={precisePointer}
                    previewFormationId={previewFormationId}
                    projection={scene.viewport}
                    store={liveStore}
                  />
                }
                highlightedPathId={hoveredLineId}
                routeDotPlayerId={routeDotPlayerId}
                routeDotPrecise={precisePointer}
                routeDotZoom={
                  camera.width > 0 ? fieldWidthPx / camera.width : 1
                }
                scene={scene}
                selection={selectionKeys}
                svgRef={fieldSvgRef}
              />
              {/*
              The picture is a picture; this is the same field as something to
              work through without a pointer. Ordinary buttons rather than a
              focus trap over the drawing, so the tab order a screen reader
              already gives him is the order he reads the Play in, and every
              one of them picks what it names (ADR 0016).
            */}
              <ul
                aria-label="Everything on the field"
                className="field-outline"
              >
                {fieldItems.map((item) => (
                  <li key={`${item.kind}:${item.id}`}>
                    <button
                      aria-pressed={
                        activeItem?.kind === item.kind &&
                        activeItem.id === item.id
                      }
                      onClick={() => pickFieldItem(item)}
                      type="button"
                    >
                      {fieldItemName(item)}
                    </button>
                  </li>
                ))}
              </ul>
              <p aria-live="polite" className="visually-hidden">
                {activeItemName}
              </p>
              <FieldMinimap
                camera={camera}
                frame={EDITOR_FRAME}
                onCamera={setCamera}
                players={editor.document.players}
              />
              <LineCountChip
                document={editor.document}
                fix={lineFix}
                offenseShown={
                  editor.document.unit !== "defense" || shadowOnField
                }
                store={liveStore}
              />
              {toast ? (
                <div className="toast" role="status">
                  <span>
                    <strong>{toast.name}</strong> {toast.text}
                  </span>
                  <button
                    onClick={() => {
                      setToast(undefined);
                      undo();
                    }}
                    title="Undo — ⌘Z"
                    type="button"
                  >
                    Undo
                  </button>
                </div>
              ) : null}
            </div>
            {phoneWorkspace ? null : playbackBar}
            {nextPhone &&
            nextChrome.phonePlayback &&
            animationPlan.items.length > 0 &&
            !interaction.drawing &&
            sheetSnap === "peek" ? (
              <ChromeSlot
                draw={nextChrome.phonePlayback}
                parts={{
                  clock: visibleClock,
                  plan: animationPlan,
                  onPlay: togglePlay,
                  onRate: changeRate,
                }}
              />
            ) : null}
          </main>
          {nextPhone && nextChrome.phoneSheet ? (
            <ChromeSlot draw={nextChrome.phoneSheet} parts={phoneSheetParts} />
          ) : inspectorOpen || phoneWorkspace ? (
            <Inspector
              ref={inspectorRef}
              labelEditor={inspectorLabelEditor}
              defensiveAdjustments={inspectorDefense}
              currentConcept={currentConcept}
              currentLineCall={currentLineCall}
              linemanCount={linemen.length}
              onCollapse={() => setInspectorOpen(false)}
              onDeselect={() => dispatchField({ type: "escape" })}
              onOpenPresets={openPresets}
              onSelectPlayer={selectRosterPlayer}
              onSheetSnap={setSheetSnap}
              openZones={openZones}
              roster={roster}
              scopeBadge={playbook.scopeBadge}
              selected={selectedThing}
              sheet={phoneWorkspace}
              sheetSnap={sheetSnap === "all" ? "full" : sheetSnap}
              unit={editor.document.unit}
              unitCalls={unitCallRows}
            />
          ) : nextTablet ? null : (
            inspectorStub
          )}
        </div>
      )}
      {nextField ? null : (
        <div className="statusbar">
          <span>{statusHint}</span>
          <div className="status-controls">
            <div className="status-zoom">
              <button
                aria-label="Zoom out"
                onClick={() =>
                  setCamera((current) =>
                    zoomCamera(current, 1.25, EDITOR_FRAME),
                  )
                }
                title="Zoom out — ⌘-"
                type="button"
              >
                −
              </button>
              <button
                aria-label={`Fit the field — ${zoomPercentage}% zoom`}
                className="zoom-percentage"
                onClick={() => setCamera(fitCamera(EDITOR_FRAME))}
                title="Fit the field — ⌘0"
                type="button"
              >
                {zoomPercentage}%
              </button>
              <button
                aria-label="Zoom in"
                onClick={() =>
                  setCamera((current) =>
                    zoomCamera(current, 1 / 1.25, EDITOR_FRAME),
                  )
                }
                title="Zoom in — ⌘="
                type="button"
              >
                +
              </button>
            </div>
            {phoneWorkspace ? playbackBar : null}
            <button
              aria-label="Fit to selection"
              className="status-selection"
              onClick={showSelection}
              title="Fit to selection — ⌘2"
              type="button"
            >
              SELECTION
            </button>
            <button
              aria-label="Center on the ball"
              className="status-ball"
              onClick={showTheBall}
              title="Center on the ball"
              type="button"
            >
              BALL
            </button>
            <span data-formation-status>{formationStatus}</span>
            <button
              aria-label="Snapping"
              aria-pressed={snapEnabled}
              className="status-snap"
              onClick={() => setSnapEnabled((enabled) => !enabled)}
              title="Turn snapping on or off — S"
              type="button"
            >
              SNAP {snapEnabled ? "ON" : "OFF"}
            </button>
            {lineStatus ? (
              <span
                className={`status-line${lineCount?.legal === false ? " illegal" : ""}`}
                data-line-status={lineCount?.legal ? "legal" : "illegal"}
                title={[
                  "Men on the line of scrimmage and in the backfield — no more than four backs, and only the end man on the line can catch a pass",
                  ...(lineCount
                    ? lineFaultWords(lineCount, editor.document.players)
                    : []),
                ].join("\n")}
              >
                {lineStatus}
              </span>
            ) : null}
            <span className="status-count">
              {editor.document.players.length}P · {editor.document.paths.length}
              R
            </span>
            {saveStateButton}
            {lifecycle ? <LifecycleIndicator lifecycle={lifecycle} /> : null}
            <button
              aria-label={syncStatusLabel(syncSnapshot)}
              className={`sync-state ${syncSnapshot.status}`}
              data-auth-status={identitySession.status}
              data-sync-status={syncSnapshot.status}
              onClick={() => {
                if (syncSnapshot.conflictCount > 0) setOverlay("conflicts");
                else void sync?.syncNow();
              }}
              type="button"
            >
              {syncStatusLabel(syncSnapshot)}
            </button>
          </div>
        </div>
      )}
      {overlay === "palette" ? paletteOverlay : null}
      {overlay === "defenses" ? (
        <DefenseBrowser
          calls={defensiveCalls}
          defensivePlayerCount={
            editor.document.players.filter(({ unit }) => unit === "defense")
              .length
          }
          favoriteIds={favoriteCallIds}
          currentCallId={onFieldCall?.formation.id}
          onRemove={removeCoachFormation}
          onSave={saveCoachDefense}
          onClose={() => {
            setOverlay(null);
            setPreviewFormationId(undefined);
          }}
          onPick={applyCallPick}
          onPreview={setPreviewFormationId}
          onToggleAssignments={() => setCallAssignments((on) => !on)}
          onToggleFavorite={toggleFavoriteCall}
          withAssignments={callAssignments}
        />
      ) : null}
      {overlay === "formations" ? (
        <FormationBrowser
          currentFormationId={onFieldFormation?.id}
          favoriteIds={favoriteFormationIds}
          formations={allFormations}
          offensivePlayerCount={
            editor.document.players.filter(({ unit }) => unit !== "defense")
              .length
          }
          onClose={() => {
            setOverlay(null);
            setPreviewFormationId(undefined);
          }}
          onPick={applyFormationPick}
          onPreview={setPreviewFormationId}
          onRemove={removeCoachFormation}
          onSave={saveCoachFormation}
          onToggleFavorite={toggleFavoriteFormation}
        />
      ) : null}
      {overlay === "presets" ? (
        <PresetPicker
          choices={presetChoices}
          favorites={chrome.favoritePresets}
          initialGroup={presetGroup}
          onClose={() => setOverlay(null)}
          onPick={pickPreset}
          onToggleFavorite={togglePresetFavorite}
          recents={chrome.recentPresets}
          unit={editor.document.unit}
        />
      ) : null}
      {overlay === "playbook" ? (
        <PlaybookBrowser
          currentPlayId={editor.document.id}
          initial={playbook.browserState}
          library={runtime.library}
          members={playbook.snapshot.members}
          onClose={() => setOverlay(null)}
          onOpen={(playId) => {
            setOverlay(null);
            if (interactionRef.current.drawing) {
              dispatchFieldRef.current({ type: "escape" });
            }
            void playbook.loadPlay(playId);
          }}
          onOpenGamePlans={() => setOverlay("game-plans")}
          onRemember={playbook.rememberBrowser}
          playTypes={playbook.snapshot.playbook.playTypes}
        />
      ) : null}
      {overlay === "game-plans" ? (
        <GamePlansWorkspace
          everyPlay={everyPlay}
          formations={allFormations}
          library={runtime.library}
          onClose={() => setOverlay(null)}
          onOpenPlay={(playId) => {
            if (interactionRef.current.drawing) {
              dispatchFieldRef.current({ type: "escape" });
            }
            void playbook.loadPlay(playId);
          }}
          playbooks={playbookSummaries}
          render={renderDiagram}
          snapshot={playbook.snapshot}
        />
      ) : null}
      {defenseAdjustmentScope !== null ? (
        <DefensiveAdjustmentsDialog
          document={editor.document}
          selectedIds={defenseAdjustmentScope}
          onEdit={(build) => runPanelEdit(build, {})}
          onClose={() => setDefenseAdjustmentScope(null)}
          onTips={() => {
            setDefenseAdjustmentScope(null);
            goToView("Tips");
          }}
        />
      ) : null}
      {sharedOverlays}
      <ContextMenu
        actions={actions}
        at={contextMenu}
        onDismiss={() => setContextMenu(undefined)}
      />
    </div>
  );
}

const storageMessages: Record<string, string> = {
  watch: "This device is running low on space for Chalk.",
  critical: "This device is nearly out of space for Chalk.",
};

type BackupState =
  | { readonly phase: "idle" }
  | { readonly phase: "working" }
  | { readonly phase: "done"; readonly message: string }
  | { readonly phase: "error"; readonly message: string };

/**
 * An encrypted backup of this device's Playbooks, and a restore from one.
 * It is this device's data rather than the play's, so it sits under
 * Settings → Account (ADR 0074) rather than in the More menu it began in.
 */
function BackupPanel({ runtime }: { runtime: ChalkRuntime }) {
  const [passphrase, setPassphrase] = useState("");
  const [state, setState] = useState<BackupState>({ phase: "idle" });

  const download = (contents: string) => {
    const url = URL.createObjectURL(
      new Blob([contents], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "chalk-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const backUp = () => {
    setState({ phase: "working" });
    runtime
      .exportEncryptedBackup(passphrase)
      .then((contents) => {
        download(contents);
        setPassphrase("");
        setState({ phase: "done", message: "Backup saved to this device." });
      })
      .catch(() =>
        setState({
          phase: "error",
          message: "Chalk could not write a backup.",
        }),
      );
  };

  const restore = (file: File) => {
    setState({ phase: "working" });
    file
      .text()
      .then((contents) => runtime.importEncryptedBackup(contents, passphrase))
      .then((result) => {
        setPassphrase("");
        setState({
          phase: "done",
          message: `Restored ${result.plays} ${
            result.plays === 1 ? "Play" : "Plays"
          }. Newer work on this device was kept.`,
        });
      })
      .catch(() =>
        setState({
          phase: "error",
          message:
            "That passphrase does not open this backup, or the file has been altered.",
        }),
      );
  };

  return (
    <div aria-label="Backup" className="backup-section" role="group">
      <div className="backup-panel">
        <label className="backup-field">
          <span>Passphrase</span>
          <input
            aria-label="Backup passphrase"
            autoComplete="off"
            onChange={(event) => setPassphrase(event.target.value)}
            type="password"
            value={passphrase}
          />
        </label>
        <button
          disabled={!passphrase || state.phase === "working"}
          onClick={backUp}
          type="button"
        >
          Back up my Playbooks
        </button>
        <label className="backup-field backup-restore">
          <span>Restore a backup</span>
          <input
            accept="application/json"
            aria-label="Backup file"
            disabled={!passphrase || state.phase === "working"}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) restore(file);
            }}
            type="file"
          />
        </label>
        {state.phase === "done" || state.phase === "error" ? (
          <p className={`backup-status ${state.phase}`} role="status">
            {state.message}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function DeviceNotices({
  onDismissRecovery,
  onReleaseStorage,
  recovery,
  storage,
}: {
  onDismissRecovery: () => void;
  onReleaseStorage: () => void;
  recovery: ChalkRuntime["recovery"] | undefined;
  storage: ChalkRuntime["storage"];
}) {
  const storageMessage = storageMessages[storage.pressure];
  if (!recovery?.interrupted && !storageMessage) return null;

  return (
    <div className="device-notices">
      {recovery?.interrupted ? (
        <div className="notice recovery" role="status">
          <span>
            Chalk closed unexpectedly
            {recovery.previousStartedAtMs === undefined
              ? ""
              : ` on ${new Date(recovery.previousStartedAtMs).toLocaleDateString()}`}
            . Every edit saved on this device is here.
          </span>
          <button onClick={onDismissRecovery} type="button">
            Dismiss
          </button>
        </div>
      ) : null}
      {storageMessage ? (
        <div
          className="notice storage"
          data-storage={storage.pressure}
          role="status"
        >
          <span>{storageMessage}</span>
          <button onClick={onReleaseStorage} type="button">
            Free space
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Full-window Present: the Play, the name, and esc back. Type is already
 * scaled 1.25× in the scene; this is the chrome around it. Animation and
 * variation stepping wait on later phases — the original's "← → variations"
 * copy stays so the affordance is visible.
 */
function DemoCursorOverlay({
  playback,
  tour,
  viewport,
}: {
  playback: DemoPlayback;
  tour: DemoTour;
  viewport: Parameters<typeof projectCoordinate>[1];
}) {
  const at = (point: { x: number; y: number }) =>
    projectCoordinate(legacyCanvasToYards(point), viewport);
  const cursor = demoCursor(tour, playback);
  return (
    <>
      {demoPulses(tour, playback).map((pulse, index) => {
        const point = at(pulse);
        return (
          <circle
            cx={point.x}
            cy={point.y}
            fill="none"
            key={`pulse-${index}`}
            opacity={pulse.opacity}
            pointerEvents="none"
            r={pulse.r}
            stroke="#0072F5"
            strokeWidth={1.6}
          />
        );
      })}
      {cursor ? (
        <g
          pointerEvents="none"
          transform={`translate(${at(cursor).x} ${at(cursor).y})`}
        >
          <path
            d="M0 0 L0 21 L5.4 16.2 L8.6 23 L12 21.4 L8.8 14.8 L15.6 14.2 Z"
            fill="rgba(0,0,0,0.18)"
            transform="translate(1.5 2)"
          />
          <path
            d="M0 0 L0 21 L5.4 16.2 L8.6 23 L12 21.4 L8.8 14.8 L15.6 14.2 Z"
            fill="#FFFFFF"
            stroke="#171717"
            strokeLinejoin="round"
            strokeWidth="1.4"
          />
        </g>
      ) : null}
    </>
  );
}

function DemoMode({
  initialTourId = "tools",
  onOpenInEditor,
  onTourChange,
  titled = false,
}: {
  /** The tour Help asked for; the panel's own tabs take over from there. */
  initialTourId?: DemoTour["id"];
  /**
   * The new shell's tab bar names no tour, so the tour names itself over
   * its field, as today's header does beside the views.
   */
  titled?: boolean;
  onOpenInEditor: (tour: DemoTour) => void;
  onTourChange: (tour: DemoTour) => void;
}) {
  const [playback, setPlayback] = useState<DemoPlayback>(() =>
    startDemo(initialTourId, performance.now()),
  );
  const tour = demoTour(playback.tourId);
  const step = tour.steps[playback.stepIndex] ?? tour.steps[0]!;
  const scene = useMemo(
    () => buildSvgRenderScene(buildRenderScene(demoTour(playback.tourId).play)),
    [playback.tourId],
  );
  const lastStep = tour.steps.length - 1;

  useEffect(() => {
    onTourChange(tour);
  }, [onTourChange, tour]);

  useEffect(() => {
    if (!playback.playing) return;
    let frame = 0;
    const loop = (now: number) => {
      setPlayback((current) =>
        tickDemo(current, demoTour(current.tourId), now),
      );
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playback.playing]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        setPlayback((current) =>
          gotoDemoStep(
            current,
            demoTour(current.tourId),
            current.stepIndex + 1,
            performance.now(),
          ),
        );
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setPlayback((current) =>
          gotoDemoStep(
            current,
            demoTour(current.tourId),
            current.stepIndex - 1,
            performance.now(),
          ),
        );
      } else if (event.key === " ") {
        event.preventDefault();
        setPlayback((current) =>
          toggleDemoPlay(current, demoTour(current.tourId), performance.now()),
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const playLabel = demoPlayLabel(playback, tour);
  const reveal = (id: string) => demoItemOpacity(tour, playback, id);

  return (
    <div aria-label="Demo" className="demo-mode" role="region">
      <nav aria-label="Drawing tools" className="demo-rail">
        {demoToolIds.map((tool) => {
          // The tour replays the original's rail as it was filmed; the
          // editor's own rail has since kept only Text (ADR 0052).
          const active = step.tool === tool;
          return (
            <div className={active ? "active" : undefined} key={tool}>
              <RailIcon glyph={tool} />
              <span>{demoToolShortcuts[tool]}</span>
            </div>
          );
        })}
      </nav>
      <div className="demo-stage">
        {titled ? (
          <h2 className="demo-heading">
            <span>{DEMO_HEADER_TITLE}</span>
            <span className="demo-heading-play">{tour.playName}</span>
          </h2>
        ) : null}
        <div className="demo-canvas">
          <FieldDiagram
            overlay={
              <DemoCursorOverlay
                playback={playback}
                tour={tour}
                viewport={scene.viewport}
              />
            }
            reveal={reveal}
            scene={scene}
          />
        </div>
        <div className="demo-caption">
          <div className="demo-caption-copy">
            <div className="demo-caption-head">
              <strong>{step.title}</strong>
              <span className="demo-keys">{step.keys}</span>
              <span className="demo-step-num">
                {playback.stepIndex + 1} / {tour.steps.length}
              </span>
            </div>
            <p>{step.caption}</p>
          </div>
          <div className="demo-dots">
            {tour.steps.map((candidate, index) => (
              <button
                aria-label={candidate.title}
                aria-current={index === playback.stepIndex ? "true" : undefined}
                className={
                  index < playback.stepIndex
                    ? "done"
                    : index === playback.stepIndex
                      ? "current"
                      : undefined
                }
                key={candidate.title}
                onClick={() =>
                  setPlayback((current) =>
                    gotoDemoStep(current, tour, index, performance.now()),
                  )
                }
                title={candidate.title}
                type="button"
              />
            ))}
          </div>
          <div className="demo-controls">
            <button
              disabled={playback.stepIndex <= 0}
              onClick={() =>
                setPlayback((current) =>
                  gotoDemoStep(
                    current,
                    tour,
                    current.stepIndex - 1,
                    performance.now(),
                  ),
                )
              }
              type="button"
            >
              Back
            </button>
            <button
              className="primary"
              onClick={() =>
                setPlayback((current) =>
                  toggleDemoPlay(current, tour, performance.now()),
                )
              }
              type="button"
            >
              {playLabel}
            </button>
            <button
              disabled={playback.stepIndex >= lastStep}
              onClick={() =>
                setPlayback((current) =>
                  gotoDemoStep(
                    current,
                    tour,
                    current.stepIndex + 1,
                    performance.now(),
                  ),
                )
              }
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      </div>
      <aside className="demo-panel" aria-label="Demos">
        <div className="demo-kicker">Demos</div>
        <div className="demo-tabs">
          {demoTours.map((candidate) => (
            <button
              className={candidate.id === tour.id ? "active" : undefined}
              key={candidate.id}
              onClick={() =>
                setPlayback(startDemo(candidate.id, performance.now()))
              }
              type="button"
            >
              {candidate.tab}
            </button>
          ))}
        </div>
        <div className="demo-kicker">{step.panel}</div>
        <div className="demo-rows">
          {step.rows.map((row, index) => {
            const on = demoPanelRowOn(step, playback.progress, index);
            return (
              <div className={on ? "on" : undefined} key={row[0]}>
                <i />
                <span>{row[1]}</span>
              </div>
            );
          })}
        </div>
        <p className="demo-panel-note">
          This panel mirrors the real right-hand inspector — whatever is
          selected on the field is what you style.
        </p>
        <button
          className="primary demo-open"
          onClick={() => onOpenInEditor(tour)}
          type="button"
        >
          Open this play in the editor
        </button>
      </aside>
    </div>
  );
}

function PresentMode({
  onLeave,
  onStep,
  playName,
  positionLine,
  scene,
  svgRef,
  timeline,
}: {
  onLeave: () => void;
  /** Previous and Next variation, for a thumb as well as the arrow keys (issue #67). */
  onStep: (direction: 1 | -1) => void;
  playName: string;
  positionLine: string;
  scene: SvgRenderScene;
  svgRef?: Ref<SVGSVGElement>;
  timeline?: ReactNode;
}) {
  return (
    <div aria-label="Present" className="present-mode" role="region">
      <div className="present-stage">
        <FieldDiagram scene={scene} svgRef={svgRef} />
      </div>
      {timeline}
      <div className="present-bar">
        <button
          aria-label="Previous variation"
          className="present-step"
          onClick={() => onStep(-1)}
          title="Previous variation — ←"
          type="button"
        >
          ‹
        </button>
        <button
          aria-label="Next variation"
          className="present-step"
          onClick={() => onStep(1)}
          title="Next variation — →"
          type="button"
        >
          ›
        </button>
        <div className="present-name">{playName}</div>
        <div className="present-pos">{positionLine}</div>
        <div className="present-hint">← → variations</div>
        <button
          aria-label="Back to the editor"
          onClick={onLeave}
          title="Back to the editor — esc"
          type="button"
        >
          Back <kbd>esc</kbd>
        </button>
      </div>
    </div>
  );
}

/** The open Play's name, edited in place: Enter keeps it, Escape puts it back. */
function PlayNameInput({
  commitPlayName,
  playName,
  resetPlayName,
  setPlayName,
}: {
  commitPlayName: () => void;
  playName: string;
  resetPlayName: () => void;
  setPlayName: (name: string) => void;
}) {
  return (
    <input
      aria-label="Play name"
      className="play-name"
      onBlur={commitPlayName}
      onChange={(event) => setPlayName(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          resetPlayName();
          event.currentTarget.blur();
        }
      }}
      spellCheck={false}
      value={playName}
    />
  );
}

function Header({
  actions,
  activeView,
  canResetPositions,
  classification,
  commitPlayName,
  demoPlayName,
  focused,
  onCloseMenu,
  onClassify,
  onCreateVersion,
  onMenu,
  onRedo,
  onResetPositions,
  onRestoreVersion,
  onUndo,
  onView,
  openMenu,
  playName,
  resetPlayName,
  runtime,
  onOpenSidebar,
  phone,
  recentOutputs,
  setPlayName,
  undo,
  unit,
  versions,
  wristband,
  zonesHidden,
}: {
  actions: ActionMap;
  wristband: WristbandPicker;
  /** Outputs run lately, under Recent in Print & export (issue #69). */
  recentOutputs?: readonly MenuEntry[];
  activeView: View;
  /** Men are off the snap — put them back where the play starts. */
  canResetPositions: boolean;
  /** The Unit · Type pill, bound to the open Play (issue #63). */
  classification: React.ReactNode;
  commitPlayName: () => void;
  demoPlayName: string;
  focused: boolean;
  onCloseMenu: () => void;
  onClassify: () => void;
  onCreateVersion: (label: string) => void;
  onMenu: (menu: "more" | "export" | "versions" | "help" | "new") => void;
  onRedo: () => void;
  onResetPositions: () => void;
  onRestoreVersion: (revisionId: string) => void;
  onUndo: () => void;
  onView: (view: View) => void;
  openMenu: Menu;
  playName: string;
  resetPlayName: () => void;
  runtime: ChalkRuntime;
  /** Opens the sidebar as a drawer — the icon at a phone header's left (ADR 0058). */
  onOpenSidebar: () => void;
  /** A screen below the editor floor. */
  phone: boolean;
  setPlayName: (name: string) => void;
  undo: EditorUndoState;
  /** The open Play's side of the ball, named on a phone's row in place of
   *  the play name. */
  unit: PlayUnit;
  versions: readonly EditorVersionSummary[];
  zonesHidden: boolean;
}) {
  const moreMenu = (
    <MoreMenu
      actions={actions}
      focused={focused}
      onDismiss={onCloseMenu}
      onToggle={() => onMenu("more")}
      open={openMenu === "more"}
      phone={phone}
      overflowActions={
        <>
          <button
            className="menu-item"
            disabled={!canResetPositions}
            onClick={() => {
              onCloseMenu();
              onResetPositions();
            }}
            type="button"
          >
            Reset positions
          </button>
          <div className="phone-overflow-actions">
            <button
              className="menu-item overflow-undo"
              disabled={!undo.canUndo}
              onClick={() => {
                onCloseMenu();
                onUndo();
              }}
              type="button"
            >
              Undo
            </button>
            <button
              className="menu-item overflow-redo"
              disabled={!undo.canRedo}
              onClick={() => {
                onCloseMenu();
                onRedo();
              }}
              type="button"
            >
              Redo
            </button>
            <button className="menu-item" onClick={onClassify} type="button">
              Play type
            </button>
          </div>
        </>
      }
      zonesHidden={zonesHidden}
    >
      <PlaySharePanel runtime={runtime} />
    </MoreMenu>
  );
  return (
    <header className={phone ? "topbar phone-topbar" : "topbar"}>
      {phone && activeView !== "Playbooks" && activeView !== "Tips" ? (
        <button
          aria-label="Open the sidebar"
          className="sidebar-open"
          onClick={onOpenSidebar}
          title="Playbook, this play, settings"
          type="button"
        >
          <SidebarIcon glyph="sidebar" />
        </button>
      ) : null}
      <div className="chalk-mark" aria-hidden="true">
        <i />
      </div>
      <strong className="brand">{PRODUCT_NAME}</strong>
      <nav className="view-tabs" aria-label="Workspace views">
        <select
          aria-label="Workspace view"
          value={activeView}
          onChange={(event) => onView(event.target.value as View)}
        >
          {!destinations.some(({ view }) => view === activeView) ? (
            <option value={activeView}>{activeView}</option>
          ) : null}
          {destinations.map(({ view, label }) => (
            <option key={view} value={view}>
              {label}
            </option>
          ))}
        </select>
        <span className="view-picker-chevron">
          <HeaderIcon glyph="chevron" />
        </span>
        {destinations.map(({ view, label }) => (
          <button
            aria-current={activeView === view ? "page" : undefined}
            className={activeView === view ? "active" : ""}
            key={view}
            onClick={() => onView(view)}
          >
            {label}
          </button>
        ))}
      </nav>
      {activeView === "Demo" ? (
        <>
          <span className="slash">/</span>
          <span className="demo-title">{DEMO_HEADER_TITLE}</span>
          <span className="demo-play-name">{demoPlayName}</span>
        </>
      ) : activeView === "Playbooks" || activeView === "Tips" ? (
        // The Playbook is managed here — not the open Play: its name, type,
        // undo and save belong to the editor and wait there.
        // Neither page has the sidebar, so the two icons at its foot stand
        // at the header's end instead (ADR 0074). More's actions are all
        // about a field these pages do not show.
        <>
          <span className="topbar-fill" />
          <div className="header-icons">
            <HelpMenu
              actions={actions}
              icon={<SidebarIcon glyph="help" />}
              onDismiss={onCloseMenu}
              onToggle={() => onMenu("help")}
              open={openMenu === "help"}
            />
            <button
              aria-label="Settings"
              className="icon-button settings"
              disabled={!actions.settings}
              onClick={actions.settings}
              title="Settings — field, playbook, appearance, account"
              type="button"
            >
              <SidebarIcon glyph="settings" />
            </button>
          </div>
        </>
      ) : (
        <>
          <span className="slash">/</span>
          {/* A phone's row names only the side of the ball; the play's name
              is the first thing in its drawer. */}
          {phone ? (
            <span className="play-unit" data-unit={unit}>
              <i />
              <span>{unitName(unit)}</span>
            </span>
          ) : (
            <PlayNameInput
              commitPlayName={commitPlayName}
              playName={playName}
              resetPlayName={resetPlayName}
              setPlayName={setPlayName}
            />
          )}
          {classification}
          <span className="top-spacer" />
          {/* Undo, Redo, Reset positions and Present are icons named for a
              screen reader, their titles saying what each would do (ADR 0057
              on a phone, ADR 0074 everywhere). */}
          <button
            aria-label="Undo"
            className="quiet icon-button undo"
            disabled={!undo.canUndo}
            onClick={onUndo}
            title={
              undo.undoLabel ? `Undo ${undo.undoLabel}` : "Nothing to undo"
            }
          >
            <HeaderIcon glyph="undo" />
          </button>
          <button
            aria-label="Redo"
            className="quiet icon-button redo"
            disabled={!undo.canRedo}
            onClick={onRedo}
            title={
              undo.redoLabel ? `Redo ${undo.redoLabel}` : "Nothing to redo"
            }
          >
            <HeaderIcon glyph="redo" />
          </button>
          <span className="divider" />
          <NewPlayMenu
            actions={actions}
            icon={phone ? <HeaderIcon glyph="plus" /> : undefined}
            onDismiss={onCloseMenu}
            onToggle={() => onMenu("new")}
            open={openMenu === "new"}
          />
          <button
            aria-label="Reset positions"
            className="quiet icon-button reset-positions"
            disabled={!canResetPositions}
            onClick={onResetPositions}
            title="Put every man back at the snap"
            type="button"
          >
            <HeaderIcon glyph="reset" />
          </button>
          <button
            aria-label="Present"
            className="quiet icon-button present"
            disabled={!actions.present || activeView === "Present"}
            onClick={actions.present}
            title="Present the play full-window — esc returns"
            type="button"
          >
            <HeaderIcon glyph="present" />
          </button>
          {moreMenu}
          <ExportMenu
            actions={actions}
            onDismiss={onCloseMenu}
            onToggle={() => onMenu("export")}
            open={openMenu === "export"}
            recent={recentOutputs}
            wristband={wristband}
          />
          <VersionsMenu
            actions={actions}
            onDismiss={onCloseMenu}
            onSnapshot={onCreateVersion}
            onToggle={() => onMenu("versions")}
            open={openMenu === "versions"}
          >
            {versions.length > 0 ? (
              <ul className="snapshot-list">
                {versions.map((version) => (
                  <li key={version.id}>
                    <span>{version.label ?? "Unnamed version"}</span>
                    <button
                      onClick={() => onRestoreVersion(version.id)}
                      type="button"
                    >
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </VersionsMenu>
        </>
      )}
    </header>
  );
}
