import type { AuthSession } from "@chalk/contracts";
import type { PlayAnimationPlan, PlayDocument } from "@chalk/domain";
import type {
  BuildEdit,
  EditorUndoState,
  FieldDrawingKind,
  FieldItemRef,
  PlaybackClock,
  PlaybackRate,
} from "@chalk/editor";
import type { ComponentType, ReactNode, Ref } from "react";

import type {
  PlayerInspectorProps,
  RouteInspectorProps,
} from "../components/chalk-app";
import type {
  ActionMap,
  MenuEntry,
} from "../components/editor-command-surface";
import type { FieldLayerToggle } from "../components/inspector-sections";
import type { SidebarRowSpec } from "../components/play-sidebar";
import type { SettingsTab } from "../components/settings-overlay";

/**
 * What today's editor hands the new shell's chrome (#280, W-000014), and
 * the chrome the shell hands back. Types only: today's shell imports this
 * file, and must never load the new shell's code.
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
  readonly session: AuthSession;
  /** Focus mode: the tab bar, sidebar, rail and inspector put away (board 26). */
  readonly focused: boolean;
  /** "Reset positions", while the play has run off its start. */
  readonly resetPositions?: () => void;
  /** "Versions…" in the app menu, and ⌘S. */
  readonly versions: VersionsParts;
  /**
   * Outputs printed lately, newest first, under Recent in Share. Each id
   * names the action in `actions` that opens Print & export on it again.
   */
  readonly recentOutputs?: readonly MenuEntry[];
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

export interface SidebarParts {
  readonly playbookName: string;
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
  readonly fold: () => void;
  /** Upright on an iPad: a drawer over the field, which closes in place of folding (W-000017). */
  readonly drawer: boolean;
  readonly settings: (tab?: SettingsTab) => void;
  readonly actions: ActionMap;
  /**
   * On an iPhone the tabs fold into the drawer (board 16): Playbooks, Game
   * Plans and the open Plays sit above the sidebar's own rows (W-000018).
   */
  readonly openPlays?: TabBarParts;
}

/**
 * What the new shell's panels need beyond today's props (W-000015). Every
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

/** A man's panel: today's props, and what boards 03, 24 and 27 add. */
export type PlayerPanelProps = PlayerInspectorProps & {
  readonly next: PanelEdits & {
    readonly document: PlayDocument;
    /** The kind of line in hand from him, while one is being drawn. */
    readonly drawing?: FieldDrawingKind;
    /** Opens Defensive adjustments on him, while a defense is on the field. */
    readonly adjustDefense?: () => void;
  };
};

/** A line's panel: today's props, and the tabs board 04 adds. */
export type RoutePanelProps = RouteInspectorProps & {
  readonly next: PanelEdits & {
    readonly document: PlayDocument;
    /** The man whose line it is: his Motion and Block tabs read his lines. */
    readonly owner?: PlayDocument["players"][number];
    readonly lines: readonly {
      readonly id: string;
      readonly kind: PlayDocument["paths"][number]["kind"];
      readonly name: string;
    }[];
    readonly onSelectLine: (pathId: string) => void;
    /** Starts a line of this kind by hand from his stance. */
    readonly onDraw: (kind: FieldDrawingKind) => void;
  };
};

/** Two men or more picked out (board 06). */
export interface GroupPanelProps extends PanelEdits {
  readonly document: PlayDocument;
  readonly selection: readonly FieldItemRef[];
  /** Opens Defensive adjustments on the defenders picked, or the defense. */
  readonly adjustDefense?: (playerIds: readonly string[]) => void;
}

/** The inspector's panels for each selection. */
export interface InspectorPanels {
  readonly player: ComponentType<PlayerPanelProps>;
  readonly route: ComponentType<RoutePanelProps>;
  readonly group: ComponentType<GroupPanelProps>;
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

/** Today's tools, and on an upright iPad the way to the sidebar's drawer. */
export interface RailParts {
  readonly tools: ReactNode;
  /** Opens the sidebar as a drawer, where it does not stand beside the field (W-000017). */
  readonly openSidebar?: () => void;
}

/** The heights an iPhone's sheet rests at, past the row it keeps while drawing (W-000018). */
export type PhoneSheetHeight = "peek" | "all" | "man";

/** One man in the sheet's chips and its "All 11" list. */
export interface PhoneSheetRow {
  readonly id: string;
  /** His letter, or the spot he plays. */
  readonly mark: string;
  /** What he plays: Receiver, Tailback, Mike. */
  readonly role: string;
  /** What he is asked to do, when he has a job. */
  readonly summary?: string;
}

/**
 * The iPhone's one sheet (boards 11, 12, 17 and 44): it never leaves the
 * screen, and moves between the peek, "All 11" and one man's rows. While a
 * line is in hand it keeps one row.
 */
export interface PhoneSheetParts {
  readonly height: PhoneSheetHeight;
  readonly onHeight: (height: PhoneSheetHeight) => void;
  /** Whose line is in hand, while one is drawn: the sheet keeps one row. */
  readonly drawing?: {
    readonly mark: string;
    readonly role: string;
    readonly noun: string;
  };
  readonly rows: readonly PhoneSheetRow[];
  readonly assigned: number;
  readonly total: number;
  /** The play call, such as the concept: "Stick". */
  readonly calls: string;
  readonly selectedId?: string;
  /** Picks a man from a chip or a row, and opens his rows. */
  readonly onSelectPlayer: (playerId: string) => void;
  /** What is picked, for the head of one man's rows. */
  readonly picked?: {
    readonly mark?: string;
    readonly title: string;
  };
  /** The picked thing's rows, at the "man" height. */
  readonly body?: ReactNode;
  /** Puts the pick down and goes back to "All 11". */
  readonly onBack: () => void;
  /**
   * A defense's unit calls (ADR 0075): Front, Coverage and the rest, at the
   * head of "All 11". A row opens the calls of its kind.
   */
  readonly unitCalls?: readonly PhoneUnitCall[];
}

/** One of a defense's unit calls in the phone's sheet. */
export interface PhoneUnitCall {
  /** The kind of call, such as "coverage". */
  readonly id: string;
  readonly label: string;
  /** The call on the field, or what the row says while there is none. */
  readonly value: string;
  readonly title: string;
  readonly disabled: boolean;
  readonly onOpen: () => void;
}

/** Playback on an iPhone's field (board 11): play, the clock, the speed and the phase. */
export interface PhonePlaybackParts {
  readonly clock: PlaybackClock;
  readonly plan: PlayAnimationPlan;
  readonly onPlay: () => void;
  readonly onRate: (rate: PlaybackRate) => void;
}

/** The new shell's chrome, drawn in place of today's header, sidebar and rail. */
export interface NextChrome {
  readonly tabBar: (parts: TabBarParts) => ReactNode;
  readonly sidebar: (parts: SidebarParts) => ReactNode;
  /** Today's tools, in the new rail. */
  readonly rail: (parts: RailParts) => ReactNode;
  /** Every tab is closed: this stands where the editor was. */
  readonly empty?: (parts: TabBarParts) => ReactNode;
  /** The command palette, drawn in place of today's. */
  readonly palette?: (parts: PaletteParts) => ReactNode;
  /** The inspector's panels, drawn in place of today's (W-000015). */
  readonly inspector?: InspectorPanels;
  /** The capsule over the field while a line is drawn (W-000015). */
  readonly drawingCapsule?: (parts: DrawingCapsuleParts) => ReactNode;
  /**
   * Under 668 px (W-000018): the bar with the menu, the Play's name, Undo,
   * Redo and More, in place of the tab bar. The menu opens the drawer.
   */
  readonly phoneBar?: (
    parts: TabBarParts & { readonly openDrawer: () => void },
  ) => ReactNode;
  /** Under 668 px, the one sheet in place of the inspector. */
  readonly phoneSheet?: (
    parts: PhoneSheetParts & { readonly ref: Ref<HTMLElement> },
  ) => ReactNode;
  /** Under 668 px, playback on the field in place of the status bar's. */
  readonly phonePlayback?: (parts: PhonePlaybackParts) => ReactNode;
}
