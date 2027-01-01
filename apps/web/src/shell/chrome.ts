import type { AuthSession } from "@chalk/contracts";
import type {
  LabelRole,
  MotionAtSnap,
  MovementPath,
  PlayAnimationPlan,
  PlayDocument,
  Player,
  ProtectionTarget,
  TextLabel,
} from "@chalk/domain";
import type {
  BuildEdit,
  DefensiveAdjustment,
  EditorUndoState,
  FieldDrawingKind,
  FieldInteractionModel,
  FieldItemRef,
  LabelAppearance,
  PlaybackClock,
  PlaybackRate,
  PlayerAppearance,
  RouteTimingField,
} from "@chalk/editor";
import type { PlaybookSummary, PlaySearchProjection } from "@chalk/local-db";
import type { ComponentType, ReactElement, ReactNode, Ref } from "react";

import type { PlayListFilter } from "../app/editor-runtime";

import type { Roster } from "../components/assignments-roster";
import type { PlayerCoverage } from "../components/cover-words";
import type {
  ActionMap,
  MenuEntry,
} from "../components/editor-command-surface";
import type { FieldLayerToggle } from "../components/inspector-sections";
import type { SettingsTab } from "../components/settings-overlay";

/**
 * What the editor hands the shell's chrome (#280, W-000014), and the chrome
 * the shell hands back. Types only, so the editor can import them without
 * loading the shell's components.
 */

/** Where the Coach is: a Play, a Playbooks page, or a screen with no tabs. */
export type ChromePage = "editor" | "playbooks" | "game-plans" | "elsewhere";

export interface ChromePlay {
  readonly id: string;
  readonly name: string;
  readonly unit: "offense" | "defense";
}

export interface TabBarParts {
  readonly page: ChromePage;
  /** The Play the editor holds. */
  readonly play: ChromePlay;
  /** The open Playbook's Plays, which name the tabs. */
  readonly plays: readonly ChromePlay[];
  readonly openPlay: (playId: string) => void;
  /** On a phone, back to its list of Plays (ADR 0096). */
  readonly showPlays?: () => void;
  readonly actions: ActionMap;
  readonly undo: EditorUndoState & {
    readonly run: () => void;
    readonly runRedo: () => void;
  };
  /** The open Play's name while the Coach types it in its tab. */
  readonly rename: {
    readonly draft: string;
    readonly set: (name: string) => void;
    readonly commit: () => void;
    readonly reset: () => void;
  };
  readonly zoom: {
    readonly percent: number;
    readonly zoomIn: () => void;
    readonly zoomOut: () => void;
    readonly fit: () => void;
    readonly fitSelection: () => void;
    readonly centerBall: () => void;
    readonly snapping: boolean;
    readonly toggleSnapping: () => void;
  };
  /**
   * The panels around the field, each with a button at the bar's right end
   * (ADR 0094). An iPhone has no such panels, so its bar gets none.
   */
  readonly panels?: PanelToggles;
  readonly session: AuthSession;
  /** Focus mode: the tab bar, sidebar, rail and inspector put away (board 26). */
  readonly focused: boolean;
  /** "Reset positions", while the play has run off its start. */
  readonly resetPositions?: () => void;
  /**
   * Installs Chalk from the browser's held prompt. Present once the Coach
   * has set the install notice aside and the browser still offers one.
   */
  readonly install?: () => void;
  /** "Versions…" in the app menu, and ⌘S. */
  readonly versions: VersionsParts;
  /**
   * Outputs printed lately, newest first, under Recent in Share. Each id
   * names the action in `actions` that opens Print & export on it again.
   */
  readonly recentOutputs?: readonly MenuEntry[];
}

/** One panel's button: whether the panel shows, and the press that flips it. */
export interface PanelToggle {
  readonly shown: boolean;
  readonly toggle: () => void;
  /** The Play gives the panel nothing to show. */
  readonly disabled?: boolean;
  /** The button itself, for a panel that closes on a press past it. */
  readonly control?: Ref<HTMLButtonElement>;
}

/** The three panels a Coach turns on and off from the tab bar (ADR 0094). */
export interface PanelToggles {
  /** The card of the Play's own settings, over the field. */
  readonly details: PanelToggle;
  /** Keeps the playback bar open; otherwise it folds into its play button. */
  readonly playback: PanelToggle;
  /** The panel at the field's right. */
  readonly inspector: PanelToggle;
}

/** The open Play's snapshots, and the two ways to keep a version of it. */
export interface VersionsParts {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly list: readonly {
    readonly id: string;
    readonly label?: string;
    readonly createdAtMs: number;
  }[];
  readonly snapshot: (label: string) => void;
  readonly restore: (versionId: string) => void;
}

/** What the command palette lists and runs (board 26). */
export interface PaletteParts {
  readonly actions: ActionMap;
  readonly commands: readonly MenuEntry[];
  readonly focused: boolean;
  readonly onClose: () => void;
}

/** The glyphs a sidebar row can name for its icon. */
type SidebarGlyph =
  "ball" | "layers" | "library" | "print" | "settings" | "help" | "sidebar";

/** One row of the sidebar: its icon, label and value, and what it opens. */
export interface SidebarRowSpec {
  readonly id: string;
  /** One of the sidebar's glyphs, or a mark drawn elsewhere: a side's letter. */
  readonly icon: SidebarGlyph | ReactElement;
  readonly label: string;
  /** What it currently says, at the row's right. */
  readonly value?: string;
  readonly title?: string;
  /** The control the row opens: a popover on a desktop, a page in the drawer. */
  readonly detail?: ReactNode;
  /**
   * What stands at the head of that control, after its title: a count, an
   * action, the ? that explains it. The title is the row's label, so every
   * popover opens the same way — name, then controls, then words.
   */
  readonly aside?: ReactNode;
  /** Runs instead of opening a detail: a browser, a destination, a dialog. */
  readonly onOpen?: () => void;
  /** Sits under the row whether or not it is open. */
  readonly below?: ReactNode;
  /** What assistive tech calls the row, when its label alone would clash. */
  readonly name?: string;
  readonly data?: Readonly<Record<string, string | undefined>>;
}

/**
 * The open Play's own settings: what it is filed as, its versions, what is on
 * the field and what the field shows. A desktop and an iPad draw them in the
 * Play details card, and an iPhone in a drawer of that name.
 */
export interface PlaySettingsParts {
  /** What the Play is filed as: its unit, and the type inside it. */
  readonly playType: SidebarRowSpec;
  /** Formation, Ball on and the shadow: what is on the field. */
  readonly onField: readonly SidebarRowSpec[];
  /** The Library row: this Play's versions and the Playbook's Plays. */
  readonly library: SidebarRowSpec;
  readonly layers: readonly FieldLayerToggle[];
  readonly toggleLayer: (id: string) => void;
  readonly fieldProfile: string;
  /** Which row's popover is open. */
  readonly open: string | null;
  readonly onOpen: (id: string | null) => void;
  readonly settings: (tab?: SettingsTab) => void;
}

/**
 * The Play details card, over the field's top right corner (ADR 0094). On an
 * iPhone it is a drawer from the same side (ADR 0096).
 */
export interface PlayDetailsParts extends PlaySettingsParts {
  readonly close: () => void;
}

/** What a phone shows: the list of Plays, one Play, or its details over it (ADR 0096). */
export type PhoneScreen = "plays" | "play" | "details";

/** The left sidebar: the Plays on this device, the newest edit first (ADR 0094). */
export interface SidebarParts {
  readonly plays: readonly PlaySearchProjection[];
  /** Every Playbook on this device, the archived ones included. */
  readonly playbooks: readonly PlaybookSummary[];
  readonly openPlaybookId: string;
  /**
   * The Play the editor holds, as it stands now. The list is read from what
   * is stored, and this one can be new or have a name still being saved.
   */
  readonly current: ChromePlay;
  /** A Formation's name by its id, for the row's last line. */
  readonly formationName: (formationId: string) => string | undefined;
  readonly filter: PlayListFilter;
  readonly onFilter: (filter: PlayListFilter) => void;
  readonly openPlay: (playId: string) => void;
  /** Starts a Play in a Playbook, which opens first if it is not the open one. */
  readonly newPlay: (unit: ChromePlay["unit"], playbookId: string) => void;
  /** Makes a Playbook, and returns its id. The open one stays open. */
  readonly createPlaybook: (name: string) => Promise<string>;
  readonly fold: () => void;
  /** The width the Coach dragged the sidebar to, or none for its own (ADR 0097). */
  readonly width: number | undefined;
  readonly onWidth: (width: number | undefined) => void;
  /** Upright on an iPad: a drawer over the field, which closes in place of folding (W-000017). */
  readonly drawer: boolean;
  /** Play groups (ADR 0098): the ones folded on this device, and what the menus do. */
  readonly groups: {
    readonly closed: readonly string[];
    readonly onClosed: (groupIds: readonly string[]) => void;
    /** Puts a Play in a group of its book, or in none. */
    readonly put: (
      play: { readonly playId: string; readonly playbookId: string },
      group: { readonly id: string } | { readonly name: string } | undefined,
    ) => Promise<void>;
    readonly rename: (
      playbookId: string,
      groupId: string,
      name: string,
    ) => Promise<void>;
    /** Ends a group. Its Plays stay. */
    readonly remove: (playbookId: string, groupId: string) => Promise<void>;
  };
  /** "Archived" (ADR 0117): whether it is unfolded, and what fills it. */
  readonly archive: {
    readonly open: boolean;
    readonly onOpen: (open: boolean) => void;
    /** Puts a Play away, or brings it back. */
    readonly put: (
      play: PlaySearchProjection,
      archived: boolean,
    ) => Promise<void>;
  };
  /** Copies a Play beside itself. The open one stays open. */
  readonly duplicatePlay: (playId: string) => Promise<void>;
  /** Copies a Play into another Playbook. The original stays in its own. */
  readonly addToPlaybook: (
    play: PlaySearchProjection,
    playbook: { readonly id: string; readonly name: string },
  ) => Promise<void>;
  /** Sends a Play to the Trash, and what the Coach is asked first. */
  readonly deletePlay: (play: PlaySearchProjection) => Promise<void>;
  readonly deletePrompt: (playId: string) => string;
  readonly settings: (tab?: SettingsTab) => void;
  readonly actions: ActionMap;
}

/** The list of Plays, which is an iPhone's first screen (ADR 0096). */
export interface PhonePlaysParts extends SidebarParts {
  /** What Chalk or the device has to say, which the field shows elsewhere. */
  readonly notices: ReactNode;
  /** What was just done to a Play, and its Undo. */
  readonly toast: ReactNode;
}

/** The iPhone's bar over an open Play. */
export interface PhoneBarParts extends TabBarParts {
  readonly showPlays: () => void;
  readonly showDetails: () => void;
  /** The list, Play details or the sheet stands over the bar, which takes no press then. */
  readonly covered: boolean;
}

/**
 * What the panels need beyond the editor's props (W-000015). Every
 * edit goes through `edit`, so it is one entry in the undo history.
 */
export interface PanelEdits {
  /**
   * One edit, built from the Play its turn in the save queue finds. A
   * coalesced edit joins the ones before it until `endGesture`, so a drag
   * across a well or a slider undoes as one.
   */
  readonly edit: (
    build: BuildEdit,
    options?: { readonly coalesce?: boolean },
  ) => void;
  /** Ends a drag or a run of keys on one control. */
  readonly endGesture: () => void;
}

/** Where a man comes in the roster, and who is on either side of him. */
export interface PanelStep {
  readonly place: number;
  readonly total: number;
  readonly before?: { readonly id: string; readonly mark: string };
  readonly after?: { readonly id: string; readonly mark: string };
}

/** The line in hand as the pointer moves it, between the Play's own saves. */
export interface LiveField {
  readonly subscribe: (listener: () => void) => () => void;
  readonly getSnapshot: () => FieldInteractionModel;
}

/** What the three dots do to what is picked, as its right-click menu does. */
export interface PickedActions {
  readonly duplicate: () => void;
  readonly bringForward: () => void;
  readonly sendBack: () => void;
  readonly remove: () => void;
}

/** One of the calls that gives every lineman his block (ADR 0081). */
export interface LineCall {
  readonly key: string;
  readonly name: string;
  readonly on: boolean;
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

/** What a man's panel shows and does (ADR 0058, ADR 0080). */
interface PlayerInspectorProps {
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
  /** Without its own heading: the phone sheet's head names him instead. */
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
  player: Player;
  /** He takes the snap: he drops, fakes and hands off rather than runs routes. */
  quarterback: boolean;
  /** What he plays, said the way the roster says it: Tight end, Mike. */
  role: string;
  /** His letter, or the spot he plays when he has none (LT, C). */
  mark?: string;
  text: Readonly<Record<"label" | "sublabel", string>>;
  scopeBadge?: string;
}

/** The Coaching fields a line's panel types into. */
export type RouteCoachingField =
  "readOrder" | "assignment" | "conversion" | "coachingNote";

/** What a line's panel shows and does (ADR 0080). */
interface RouteInspectorProps {
  /** Where the back arrow goes: the panel before this one, or the play. */
  backLabel?: string | undefined;
  /** Without its own heading: the phone sheet's head names it instead. */
  bare?: boolean;
  branchIndex?: number;
  /**
   * The calls this line can be redrawn as, the same ones his own panel
   * offers, so a new alternate is given a call where it lands. Absent for a
   * line with no calls of its own, such as the ball's flight.
   */
  quickCalls?: {
    readonly calls: readonly { readonly key: string; readonly name: string }[];
    /** The one it is now, by its key. Nothing for a line drawn by hand. */
    readonly running: string | undefined;
    readonly onApply: (presetKey: string) => void;
  };
  coaching: Readonly<Record<RouteCoachingField, string>>;
  /**
   * Whether a route of his can fork into a choice. A quarterback's line is
   * his whole call (a drop, a boot, a handoff), not a stem he reads off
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
  /** Puts a hezzy on the picked break, or takes off the one it has. */
  onHezzy: () => void;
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
   * What this line can still be turned into. A back's route can become the
   * ball's flight, a defender's drop a blitz or a stunt, and a receiver's
   * route or a lineman's block only ever what it is (ADR 0080). With nothing
   * else to offer, no picker is shown.
   */
  kinds: readonly MovementPath["kind"][];
}

/** A man's panel, with what its pictures and its three dots need. */
export type PlayerPanelProps = PlayerInspectorProps & {
  readonly next: PanelEdits & {
    readonly document: PlayDocument;
    /** The kind of line in hand from him, while one is being drawn. */
    readonly drawing?: FieldDrawingKind;
    /** The line in hand itself, for the picture that follows the pointer. */
    readonly live: LiveField;
    /** The men beside him. Left out on a phone, whose sheet has its own. */
    readonly step: PanelStep | undefined;
    readonly onStep: (playerId: string) => void;
    readonly picked: PickedActions;
    /** The calls for the whole line, in a lineman's panel. */
    readonly line: {
      readonly men: number;
      readonly calls: readonly LineCall[];
      readonly onCall: (key: string) => void;
      /** The protection that is on, and the way to the rest (ADR 0115). */
      readonly protection: IdleCall;
    };
    /** Forks one of his routes at its last break. */
    readonly onAddChoice: (pathId: string) => void;
    /** Sets a defender's technique, his reads or his depth (ADR 0092). */
    readonly adjust: (action: DefensiveAdjustment) => void;
    /** The receivers he can plaster, as the field reads them. */
    readonly receivers: readonly {
      readonly id: string;
      readonly name: string;
    }[];
  };
};

/** A line's panel, with the picture of it and the man it belongs to. */
export type RoutePanelProps = RouteInspectorProps & {
  readonly next: PanelEdits & {
    readonly document: PlayDocument;
    /** The man whose line it is. */
    readonly owner?: PlayDocument["players"][number];
    /** What he plays, said the way the roster says it. */
    readonly role: string;
    /** The men beside him. Left out on a phone, whose sheet has its own. */
    readonly step: PanelStep | undefined;
    readonly onStep: (playerId: string) => void;
    readonly onAddAlternate: () => void;
    /** What he is doing at the snap, on a motion's own panel. */
    readonly onAtSnap: (atSnap: MotionAtSnap) => void;
  };
};

/** A note picked out on the field (ADR 0106). */
export interface NotePanelProps {
  /** Where the back arrow goes: the panel before this one, or the play. */
  readonly backLabel?: string | undefined;
  readonly label: TextLabel;
  /** The draft the Coach is typing, which leads the committed text. */
  readonly text: string;
  readonly onAppearance: (appearance: LabelAppearance) => void;
  readonly onDelete: () => void;
  readonly onDeselect: () => void;
  readonly onRole: (role: LabelRole) => void;
  readonly onText: (text: string) => void;
  readonly onTextCommitted: () => void;
}

/** Two men or more picked out (board 06). */
export interface GroupPanelProps extends PanelEdits {
  readonly document: PlayDocument;
  readonly selection: readonly FieldItemRef[];
  /** What the roster calls each man, by his id: his letter, or his spot. */
  readonly marks: ReadonlyMap<string, string>;
  readonly picked: PickedActions;
  /** Defensive adjustments for the defenders among them. */
  readonly adjustments?: ReactNode;
}

/** Defensive adjustments, in the panel beside the field (ADR 0092). */
export interface DefenseAdjustmentsProps {
  readonly document: PlayDocument;
  /** The defenders it changes. Left out, it changes the whole defense. */
  readonly playerIds?: readonly string[];
  /** One adjustment to the men above, undone as one. */
  readonly adjust: (action: DefensiveAdjustment) => void;
  readonly isExpanded: boolean;
  readonly onExpandedChange: () => void;
  readonly onTips?: () => void;
}

/** Protection adjustments, in the panel beside the field (ADR 0115). */
export interface ProtectionAdjustmentsProps {
  readonly document: PlayDocument;
  /** Adjusts for this defender, or takes the adjustment off with none. */
  readonly onAdjust: (
    target: ProtectionTarget,
    defenderId: string | undefined,
  ) => void;
  readonly onReset: () => void;
  readonly isExpanded: boolean;
  readonly onExpandedChange: () => void;
}

/** One of the Play's calls in the panel with nobody picked. */
export interface IdleCall {
  /** The kind of call, such as "coverage". */
  readonly id: string;
  readonly label: string;
  /** The call on the field now, if one is. */
  readonly current?: string;
  readonly title: string;
  readonly isDisabled: boolean;
  readonly onOpen: () => void;
}

/** What is left to do on the Play, with nobody picked (ADR 0108). */
export interface IdlePanelProps {
  readonly document: PlayDocument;
  readonly roster: Roster;
  /** The calls the whole unit is given, in the order they are called. */
  readonly calls: readonly IdleCall[];
  /** Protection adjustments, on an offense with a line (ADR 0115). */
  readonly protection?: ReactNode;
  /** The shadow defense's unit calls, while an offensive Play shows one. */
  readonly shadowCalls?: readonly IdleCall[] | undefined;
  /** Defensive adjustments, while there is a defense to see. */
  readonly adjustments?: ReactNode;
  readonly scopeBadge?: string | undefined;
  /** The rows left open, remembered on this device. */
  readonly open: Readonly<Record<string, boolean>>;
  readonly onToggle: (id: string) => void;
  readonly onSelectPlayer: (playerId: string) => void;
  /** Opens the formations, or the defenses on a defensive Play. */
  readonly onPickSet: () => void;
}

/** The inspector's panels for each selection. */
interface InspectorPanels {
  readonly idle: ComponentType<IdlePanelProps>;
  readonly player: ComponentType<PlayerPanelProps>;
  readonly route: ComponentType<RoutePanelProps>;
  readonly note: ComponentType<NotePanelProps>;
  readonly group: ComponentType<GroupPanelProps>;
  readonly adjustments: ComponentType<DefenseAdjustmentsProps>;
  readonly protection: ComponentType<ProtectionAdjustmentsProps>;
}

/** A line in hand (board 24): what the capsule over the field shows and does. */
export interface DrawingCapsuleParts {
  readonly kind: FieldDrawingKind;
  /** The line in words: route, motion, block, zone drop. */
  readonly noun: string;
  /** Breaks placed so far, past the man's stance. */
  readonly breaks: number;
  readonly freeDraw: boolean;
  readonly setFreeDraw: (on: boolean) => void;
  readonly finish: () => void;
  readonly cancel: () => void;
}

/** The drawing tools, and the way back to a sidebar that is put away. */
export interface RailParts {
  readonly tools: ReactNode;
  /** Brings the sidebar back: a drawer on an upright iPad (W-000017), and beside the field elsewhere. */
  readonly openSidebar?: () => void;
}

/**
 * What an iPhone's sheet shows (W-000018, ADR 0110): closed off the field,
 * or floating over the dimmed field on "all" eleven or on one "man".
 */
export type PhoneSheetHeight = "closed" | "all" | "man";

/** One man in the sheet's "All 11" list and rail. */
interface PhoneSheetRow {
  readonly id: string;
  /** His letter, or the spot he plays. */
  readonly mark: string;
  /** What he plays: Receiver, Tailback, Mike. */
  readonly role: string;
  /** What he is asked to do, when he has a job. */
  readonly summary?: string;
}

/**
 * The iPhone's floating inspector panel (ADR 0110). It stays off screen until
 * opened on "All 11" or one picked item's rows, and stays closed while a line
 * is drawn.
 */
export interface PhoneSheetParts {
  readonly height: PhoneSheetHeight;
  readonly onHeight: (height: PhoneSheetHeight) => void;
  /** True while a line is being drawn, which keeps the panel closed. */
  readonly drawing?: boolean;
  readonly rows: readonly PhoneSheetRow[];
  readonly assigned: number;
  readonly total: number;
  /** The play call, such as the concept: "Stick". */
  readonly calls: string;
  readonly selectedId?: string;
  /** Picks a man from a chip or a row, and opens his rows. */
  readonly onSelectPlayer: (playerId: string) => void;
  /**
   * The one thing picked, for the head over its rows: the man it is about, or
   * "Text" for a note.
   */
  readonly picked?: {
    readonly id: string;
    readonly mark?: string;
    readonly title: string;
    readonly unit?: Player["unit"];
  };
  /** The picked thing's rows. */
  readonly body?: ReactNode;
  /** Puts the pick down and goes back to "All 11". */
  readonly onBack: () => void;
  /**
   * The calls at the head of "All 11": a defense's unit calls (ADR 0075),
   * or the offense's Line call. A row opens the calls of its kind.
   */
  readonly unitCalls?: readonly PhoneUnitCall[];
  /** Protection adjustments, under the offense's calls. */
  readonly protection?: ReactNode;
  /** The shadow defense's unit calls, while an offensive Play shows one. */
  readonly shadowCalls?: readonly PhoneUnitCall[];
  /** Defensive adjustments, under the calls. */
  readonly adjustments?: ReactNode;
  /** The zones the coverage plays that nobody is in, named over the calls. */
  readonly openZones?: readonly string[];
}

/** One of the Play's calls in the phone's sheet. */
interface PhoneUnitCall {
  /** The kind of call, such as "coverage". */
  readonly id: string;
  readonly label: string;
  /** The call on the field, or what the row says while there is none. */
  readonly value: string;
  readonly title: string;
  readonly disabled: boolean;
  readonly onOpen: () => void;
}

/** Compact field buttons on an iPhone: open "All 11", and open a selected line's panel. */
export interface PhoneFieldControlsParts {
  readonly assigned: number;
  readonly total: number;
  /** The play call, such as the concept or coverage: "Pass set", "Cover 3". */
  readonly calls: string;
  readonly onOpenAll: () => void;
  /** Set while a single line is selected on the field so one tap opens its panel. */
  readonly selectedLine?: {
    /** The line's word in lowercase: "route", "block", "motion", "zone", "blitz", "man". */
    readonly kind: string;
    readonly onEdit: () => void;
  };
}

/** Playback on an iPhone's field (board 11): play, the clock, the speed and the phase. */
export interface PhonePlaybackParts {
  readonly clock: PlaybackClock;
  readonly plan: PlayAnimationPlan;
  readonly onPlay: () => void;
  readonly onRate: (rate: PlaybackRate) => void;
}

/** The chrome the shell draws around the editor. */
export interface NextChrome {
  readonly tabBar: (parts: TabBarParts) => ReactNode;
  readonly sidebar: (parts: SidebarParts) => ReactNode;
  /** The open Play's settings, on a card over the field. */
  readonly playDetails: (parts: PlayDetailsParts) => ReactNode;
  /** The drawing tools, in the rail. */
  readonly rail: (parts: RailParts) => ReactNode;
  /** Every tab is closed: this stands where the editor was. */
  readonly empty?: (parts: TabBarParts) => ReactNode;
  readonly palette: (parts: PaletteParts) => ReactNode;
  /** The inspector's panels (W-000015). */
  readonly inspector: InspectorPanels;
  /** The capsule over the field while a line is drawn (W-000015). */
  readonly drawingCapsule: (parts: DrawingCapsuleParts) => ReactNode;
  /**
   * Under 668 px (W-000018): the bar with the way back to the Plays, the
   * Play's name, Undo, Redo and More, in place of the tab bar.
   */
  readonly phoneBar: (parts: PhoneBarParts) => ReactNode;
  /** Under 668 px, the first screen: every Play, the newest edit first. */
  readonly phonePlays: (parts: PhonePlaysParts) => ReactNode;
  /** Under 668 px, the open Play's settings, from the bar's More menu. */
  readonly phoneDetails: (parts: PlayDetailsParts) => ReactNode;
  /** Under 668 px, the floating panel in place of the inspector. */
  readonly phoneSheet: (
    parts: PhoneSheetParts & { readonly ref: Ref<HTMLElement> },
  ) => ReactNode;
  /** Under 668 px, the compact field buttons for "All 11" and a selected line. */
  readonly phoneFieldControls: (parts: PhoneFieldControlsParts) => ReactNode;
  /** Under 668 px, playback on the field. */
  readonly phonePlayback: (parts: PhonePlaybackParts) => ReactNode;
}
