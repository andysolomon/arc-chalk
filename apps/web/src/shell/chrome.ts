import type { AuthSession } from "@chalk/contracts";
import type { EditorUndoState } from "@chalk/editor";
import type { ReactNode } from "react";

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
  readonly settings: (tab?: SettingsTab) => void;
  readonly actions: ActionMap;
}

/** The new shell's chrome, drawn in place of today's header, sidebar and rail. */
export interface NextChrome {
  readonly tabBar: (parts: TabBarParts) => ReactNode;
  readonly sidebar: (parts: SidebarParts) => ReactNode;
  /** Today's tools, in the new rail. */
  readonly rail: (tools: ReactNode) => ReactNode;
  /** Every tab is closed: this stands where the editor was. */
  readonly empty?: (parts: TabBarParts) => ReactNode;
  /** The command palette, drawn in place of today's. */
  readonly palette?: (parts: PaletteParts) => ReactNode;
}
