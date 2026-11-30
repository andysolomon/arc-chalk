/**
 * What board 25 (menus) and board 09 (Settings) draw, as data the spike
 * renders. Labels, shortcuts and order come from
 * docs/design/paper-chrome-overhaul/artboards.ts.
 */
import type { IconName } from "./icons";

export interface MenuRow {
  readonly id: string;
  readonly label: string;
  readonly keys?: string;
  readonly icon?: IconName;
  readonly tone?: "accent" | "danger";
  /** Drawn on the well, as board 25 draws the current choice. */
  readonly on?: boolean;
}

/** Rows between two separators, with an optional label above them. */
export interface MenuSection {
  readonly id: string;
  readonly head?: string;
  readonly rows: readonly MenuRow[];
}

export interface MenuSpec {
  /** The trigger's look, and which side of it the menu opens from. */
  readonly trigger: "tile" | "zoom" | "avatar";
  readonly align: "start" | "end";
  readonly id: "app" | "new-play" | "zoom" | "account";
  readonly title: string;
  readonly where: string;
  /** The trigger's accessible name. */
  readonly label: string;
  readonly sections: readonly MenuSection[];
}

export const MENUS: readonly MenuSpec[] = [
  {
    id: "app",
    trigger: "tile",
    align: "start",
    title: "App menu",
    where: "The menu button, at the left of the tab bar",
    label: "App menu",
    sections: [
      {
        id: "edit",
        rows: [
          { id: "undo", label: "Undo", keys: "⌘Z", icon: "undo" },
          { id: "redo", label: "Redo", keys: "⇧⌘Z", icon: "redo" },
        ],
      },
      {
        id: "play",
        rows: [
          { id: "reset", label: "Reset positions", icon: "reset" },
          { id: "versions", label: "Versions…", icon: "clock" },
        ],
      },
      {
        id: "view",
        rows: [
          {
            id: "palette",
            label: "Command palette",
            keys: "⌘K",
            icon: "search",
          },
          { id: "focus", label: "Focus mode", keys: "⌘.", icon: "eye" },
          {
            id: "rail",
            label: "Minimize UI to rail",
            keys: "⇧.",
            icon: "sidebar",
          },
        ],
      },
      {
        id: "app",
        rows: [
          { id: "settings", label: "Settings", keys: "⌘,", icon: "gear" },
          { id: "shortcuts", label: "Shortcuts", keys: "?", icon: "keyboard" },
          { id: "demo", label: "Demo", icon: "play" },
        ],
      },
    ],
  },
  {
    id: "new-play",
    trigger: "tile",
    align: "start",
    title: "New Play",
    where: "The + after the last tab",
    label: "New Play",
    sections: [
      {
        id: "new",
        head: "New",
        rows: [
          { id: "offense", label: "Offensive Play", keys: "⌘N", on: true },
          { id: "defense", label: "Defensive Play", keys: "⇧⌘N" },
        ],
      },
      {
        id: "from",
        rows: [
          { id: "formation", label: "From a formation…" },
          { id: "duplicate", label: "Duplicate this Play", keys: "⌘D" },
        ],
      },
    ],
  },
  {
    id: "zoom",
    trigger: "zoom",
    align: "start",
    title: "Zoom",
    where: "The percentage, at the right of the tab bar",
    label: "Zoom",
    sections: [
      {
        id: "zoom",
        rows: [
          { id: "in", label: "Zoom in", keys: "⌘+" },
          { id: "out", label: "Zoom out", keys: "⌘-" },
          { id: "fit", label: "Zoom to fit", keys: "⇧1" },
          { id: "selection", label: "Zoom to selection", keys: "⇧2" },
          { id: "actual", label: "Zoom to 100%", keys: "⌘0" },
        ],
      },
      {
        id: "field",
        rows: [
          {
            id: "snap",
            label: "Snap to grid",
            keys: "On · S",
            on: true,
            tone: "accent",
          },
          { id: "minimap", label: "Minimap", keys: "Off" },
          { id: "ball", label: "Center on the ball", keys: "B" },
        ],
      },
    ],
  },
  {
    id: "account",
    trigger: "avatar",
    align: "end",
    title: "Account",
    where: "The avatar, at the right end of the tab bar",
    label: "Account",
    sections: [
      {
        id: "sync",
        head: "Synced just now",
        rows: [
          { id: "account", label: "Account", icon: "user" },
          {
            id: "review",
            label: "2 changes to review",
            icon: "cloud",
            keys: "Open",
            tone: "accent",
          },
          {
            id: "backup",
            label: "Back up Playbooks…",
            icon: "download",
          },
        ],
      },
      {
        id: "out",
        rows: [{ id: "sign-out", label: "Sign out", tone: "danger" }],
      },
    ],
  },
];

export interface SettingsTab {
  readonly name: string;
  readonly value: string;
  readonly icon: IconName;
}

export const SETTINGS_TABS: readonly SettingsTab[] = [
  { name: "Field", value: "College", icon: "sliders" },
  { name: "Playbook", value: "4 types", icon: "book" },
  { name: "History", value: "14 saves", icon: "clock" },
  { name: "Print & export", value: "Letter", icon: "print" },
  { name: "Appearance", value: "Dark", icon: "sun" },
  { name: "Account", value: "Synced", icon: "user" },
  { name: "About", value: "v1.0", icon: "info" },
];

export function rowClass(row: MenuRow): string {
  return [
    "kit-menu-item",
    row.on ? "is-on" : "",
    row.tone ? `is-${row.tone}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function triggerClass(spec: MenuSpec): string {
  return `kit-trigger is-${spec.trigger}`;
}
