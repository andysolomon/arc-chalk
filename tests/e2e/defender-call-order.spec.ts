import { type Locator, type Page } from "@playwright/test";
import { expect, openSeededEditor, startNewPlay, test } from "./fixtures";
import { assignmentButton, callsOnMap } from "./defense-helpers";
import {
  hisAssignments,
  linePanel,
  manPanel,
  openLineCall,
} from "./next-inspector";

/**
 * A defender's calls stand where they are on the field (ADR 0108): the deep
 * zones over the underneath ones, then the gaps out from the ball on his side,
 * then a man of his own. A man on the front has the front's calls and the gaps
 * first. Every defender has every call, since a scheme asks for odd ones. Each
 * kind of man in 4-3 Cover 3 is picked in turn, and his panel is saved as the
 * run's artifact.
 */

const DEEP = ["Deep 1/4", "Deep 1/3", "Deep 1/2", "Middle 1/3"];
const UNDER = ["Curl / flat", "Hook", "Robber"];
const GAPS = ["A gap", "B gap", "C gap", "D gap"];
const FRONT = [
  "Rush",
  "Contain",
  "Slant in",
  "Slant out",
  "T-E twist",
  "E-T twist",
  "Spill",
  "Squeeze",
];
const OTHER = ["Man", "QB spy"];

async function openFourThree(page: Page): Promise<void> {
  await openSeededEditor(page);
  await startNewPlay(page, "defensive");
  await page.keyboard.press("Control+Shift+d");
  const browser = page.getByRole("dialog", { name: "Defenses" });
  await expect(browser).toBeVisible();
  await browser
    .getByRole("textbox", { name: "Search defenses" })
    .fill("4-3 Cover 3");
  await browser.getByText("4-3 Cover 3", { exact: true }).click();
  await expect(browser).toBeHidden();
  await expect(
    page.locator('[data-scene-player][aria-label$="defense player"]'),
  ).toHaveCount(11);
}

/** The defenders lettered `label`, from the left of the field. */
async function lettered(
  page: Page,
  label: string,
): Promise<readonly Locator[]> {
  const men = page.locator(`[aria-label="${label} defense player"]`);
  const placed = await Promise.all(
    (await men.all()).map(async (man) => ({
      man,
      x: Number(
        /translate\(([-\d.]+)/.exec(
          (await man.getAttribute("transform")) ?? "",
        )?.[1],
      ),
    })),
  );
  return placed.sort((left, right) => left.x - right.x).map(({ man }) => man);
}

async function pick(page: Page, man: Locator, role: string): Promise<void> {
  await page.keyboard.press("Escape");
  await man.click({ force: true });
  await expect(manPanel(page)).toContainText(role);
}

/** Where a call's button is on the page. */
async function placeOf(
  page: Page,
  call: string,
): Promise<{ readonly x: number; readonly y: number }> {
  const box = (await (await assignmentButton(page, call)).boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("puts every defender's calls where they are on the field, and the front's calls first for a man on it", async ({
  page,
}, testInfo) => {
  await openFourThree(page);
  const men = [
    { label: "F", role: "Free safety", first: DEEP },
    { label: "$", role: "Strong safety", first: DEEP },
    { label: "C", role: "Left corner", first: DEEP },
    { label: "M", role: "Mike", first: DEEP },
    { label: "E", role: "Left end", first: FRONT },
  ] as const;
  for (const { label, role, first } of men) {
    const [man] = await lettered(page, label);
    await pick(page, man!, role);

    // He has every call he can be given, once. The front's own calls, such as
    // a twist, are for the men on it.
    const calls = await callsOnMap(page);
    const isOnFront = label === "E";
    expect([...calls].sort(), role).toEqual(
      [
        ...DEEP,
        ...UNDER,
        ...GAPS,
        ...OTHER,
        ...(isOnFront ? FRONT : []),
      ].sort(),
    );

    // Down his map as they are down the field: deep, underneath, the gaps,
    // then a man of his own. The front leads for a man on it.
    const rows = (
      isOnFront
        ? ["Rush", "A gap", "Deep 1/3", "Hook", "Man"]
        : ["Deep 1/3", "Hook", "A gap", "Man"]
    ).map((call) => placeOf(page, call));
    const down = (await Promise.all(rows)).map(({ y }) => y);
    expect(down, role).toEqual([...down].sort((one, other) => one - other));
    expect(calls.slice(0, first.length), role).toEqual([...first]);

    await manPanel(page).screenshot({
      path: testInfo.outputPath(`${label}-calls.png`),
    });
  }
});

test("runs the gaps out from the ball on the side he is on", async ({
  page,
}, testInfo) => {
  await openFourThree(page);
  const ends = await lettered(page, "E");
  for (const [man, role, outward] of [
    [ends[0]!, "Left end", -1],
    [ends.at(-1)!, "Right end", 1],
  ] as const) {
    await pick(page, man, role);
    const across = (
      await Promise.all(GAPS.map((gap) => placeOf(page, gap)))
    ).map(({ x }) => x * outward);
    expect(across, role).toEqual([...across].sort((one, two) => one - two));
    await manPanel(page).screenshot({
      path: testInfo.outputPath(`${role.toLowerCase().replace(" ", "-")}.png`),
    });
  }
});

test("sends a corner through the D gap, and redraws his line as another call from its own panel", async ({
  page,
}, testInfo) => {
  await openFourThree(page);

  // Not a corner's call, and his when the scheme asks for it.
  const [corner] = await lettered(page, "C");
  await pick(page, corner!, "Left corner");
  const sent = await assignmentButton(page, "D gap");
  await sent.click();
  await expect(sent).toHaveAttribute("aria-pressed", "true");
  // His line's row names the call drawn, and its kind, Blitz, before it.
  const row = await hisAssignments(page);
  await expect(row).toContainText("D gap");
  await expect(row).toContainText("Blitz");
  await manPanel(page).screenshot({
    path: testInfo.outputPath("corner-sent-d-gap.png"),
  });

  // His line's panel says the call it is, and has the same map to change it.
  await row.getByRole("button", { name: "Edit Blitz" }).click();
  const line = linePanel(page);
  await expect(
    line.getByRole("button", { name: "Blitz: D gap" }),
  ).toBeVisible();
  const calls = (await openLineCall(page)).getByRole("group", {
    name: "Quick assignments",
  });
  await expect(calls.getByRole("button", { name: "D gap" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Another call redraws the line, and the Coach stays on it.
  await calls.getByRole("button", { name: "C gap" }).click();
  await expect(
    line.getByRole("button", { name: "Blitz: C gap" }),
  ).toBeVisible();
  const inspector = page.getByRole("complementary", { name: "Play inspector" });
  await inspector.screenshot({
    path: testInfo.outputPath("corner-redrawn-c-gap.png"),
  });

  // The call it is, picked again, takes it off him, and he is still picked.
  await (
    await openLineCall(page)
  )
    .getByRole("button", { name: "C gap", exact: true })
    .click();
  await expect(line).toHaveCount(0);
  await expect(manPanel(page, "C")).toBeVisible();
  await expect(await assignmentButton(page, "C gap")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
