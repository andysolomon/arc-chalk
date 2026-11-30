import { expect, type Page } from "@playwright/test";

/**
 * Shared by shell-kit-spike.spec.ts (desktop) and
 * phone-shell-kit-spike.spec.ts (touch): the kits on the spike screen and
 * what each of board 25's menus holds.
 */
export const KITS = [
  { id: "react-aria", name: "React Aria Components" },
  { id: "base-ui", name: "Base UI" },
];

export const MENUS = [
  {
    trigger: "App menu",
    rows: [
      "Undo",
      "Redo",
      "Reset positions",
      "Versions…",
      "Command palette",
      "Focus mode",
      "Minimize UI to rail",
      "Settings",
      "Shortcuts",
      "Demo",
    ],
  },
  {
    trigger: "New Play",
    rows: [
      "Offensive Play",
      "Defensive Play",
      "From a formation…",
      "Duplicate this Play",
    ],
  },
  {
    trigger: "Zoom",
    rows: [
      "Zoom in",
      "Zoom out",
      "Zoom to fit",
      "Zoom to selection",
      "Zoom to 100%",
      "Snap to grid",
      "Minimap",
      "Center on the ball",
    ],
  },
  {
    trigger: "Account",
    rows: ["Account", "2 changes to review", "Back up Playbooks…", "Sign out"],
  },
] as const;

export async function openKitSpike(
  page: Page,
  kit: string,
  density: "pointer" | "touch",
): Promise<void> {
  await page.goto(`/?shell=next&spike=kit&kit=${kit}&density=${density}`);
  // The kit loads in its own chunk, which a cold dev server can take a
  // while to serve.
  await expect(page.getByRole("button", { name: "App menu" })).toBeVisible({
    timeout: 30_000,
  });
}

/** The open menu's rows, in order, as a Coach reads them. */
export async function expectRows(
  page: Page,
  rows: readonly string[],
): Promise<void> {
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem")).toHaveText(rows.map(exactly));
}

function exactly(text: string): RegExp {
  return new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
}
