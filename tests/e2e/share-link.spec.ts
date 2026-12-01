import type { Page } from "@playwright/test";

import { expect as baseExpect, shellUnderTest, test } from "./fixtures";
import {
  answerShare,
  EDITOR_CONTROLS,
  NOTES,
  PLAY,
  pinFonts,
  SECRET,
  shareLink,
  TITLE,
} from "./share-link";

// The redrawn page loads in its own chunk, which a busy dev server can take
// a few seconds to build on first use.
const expect = baseExpect.configure({ timeout: 15_000 });

test("Share Link keeps the fragment off the network and asks for it when missing", async ({
  page,
}) => {
  const requested: string[] = [];
  page.on("request", (request) => {
    requested.push(request.url());
  });

  await page.goto("/s/share_public");
  await expect(page.getByRole("alert")).toContainText(
    "full address, including the part after #",
  );

  await page.goto(`/s/share_public#${SECRET}`);
  await expect(page.getByRole("alert")).toBeVisible();
  expect(requested.some((url) => url.includes(SECRET))).toBe(false);
  expect(page.url()).toContain(`#${SECRET}`);

  const scriptSources = await page
    .locator("script[src]")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("src") ?? ""),
    );
  expect(
    scriptSources.every(
      (src) =>
        src.startsWith("/") ||
        src.startsWith(".") ||
        src.startsWith(page.url().slice(0, page.url().indexOf("/s/"))),
    ),
  ).toBe(true);
});

test("Share & assets lives in the More menu, not the idle inspector", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Share & assets" }),
  ).toHaveCount(0);

  if (shellUnderTest === "next") {
    // The new shell's Share & assets is the Share panel in its tab bar.
    await page
      .getByRole("banner", { name: "Tab bar" })
      .getByRole("button", { name: "Share", exact: true })
      .click();
  } else {
    await page.getByRole("button", { name: "More actions" }).click();
    await page.getByRole("button", { name: "Share & assets" }).click();
  }
  await expect(
    page.getByRole("heading", { name: "Attach image" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Film Reference" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Share Link" })).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Play inspector" }),
  ).toBeVisible();
});

/** A 4 by 4 orange PNG, the image a Coach attaches. */
const ORANGE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGP438AARwzEcQB+ohfxXaFgBQAAAABJRU5ErkJggg==",
  "base64",
);

/**
 * Share & assets, open: the More menu's panel in today's shell, the tab
 * bar's Share panel in the new one, with each section's fields showing.
 */
async function openShareAssets(page: Page) {
  if (shellUnderTest === "next") {
    await page
      .getByRole("banner", { name: "Tab bar" })
      .getByRole("button", { name: "Share", exact: true })
      .click();
    const panel = page.getByRole("dialog", { name: "Share" });
    // "Attach image" and "Film Reference" fold under their headings.
    for (const name of ["Attach image", "Film Reference"]) {
      await panel
        .getByRole("heading", { name })
        .getByRole("button", { name })
        .click();
    }
    return panel;
  }
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("button", { name: "Share & assets" }).click();
  return page.locator(".share-assets-panel");
}

test("attaches an image and a Film Reference to the open Play, and keeps both", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "One engine is enough to check what the Play stores.",
  );
  await page.goto("/");
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  let panel = await openShareAssets(page);

  await panel.getByLabel("Image caption").fill("Stack release");
  const image = {
    name: "release.png",
    mimeType: "image/png",
    buffer: ORANGE_PNG,
  };
  if (shellUnderTest === "next") {
    const chooser = page.waitForEvent("filechooser");
    await panel.getByRole("button", { name: "Choose image…" }).click();
    await (await chooser).setFiles(image);
  } else {
    await panel.getByLabel("Attach image").setInputFiles(image);
  }
  await expect(panel.getByRole("status")).toHaveText(
    "Image attached on this device.",
  );
  await expect(panel.getByText("Stack release", { exact: true })).toBeVisible();

  await panel
    .getByLabel("Film Reference address")
    .fill("https://film.example/week-4");
  await panel.getByLabel("Film Reference label").fill("Week 4 cut-up");
  await panel.getByRole("button", { name: "Add Film Reference" }).click();
  await expect(panel.getByText("Film Reference added.")).toBeVisible();
  const film = panel.getByRole("link", { name: "Week 4 cut-up" });
  await expect(film).toHaveAttribute("href", "https://film.example/week-4");
  await expect(film).toHaveAttribute("rel", /noopener/);
  await page.screenshot({
    path: testInfo.outputPath("share-assets-attached.png"),
  });

  // Both are the Play's: they are there after a reload.
  await page.reload();
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible();
  panel = await openShareAssets(page);
  await expect(panel.getByText("Stack release", { exact: true })).toBeVisible();
  await expect(
    panel.getByRole("link", { name: "Week 4 cut-up" }),
  ).toBeVisible();
});

/*
 * W-000012 (#286): the page a Share Link opens, redrawn to boards 38 and 40
 * of the Paper kit behind `?shell=next`. Without the flag the page stays as
 * it is. The phone's board, 39, is in phone-share-link.spec.ts. Ends on
 * share-link-board-38.png and share-link-revoked.png, baselines drawn in
 * Chromium at 1440 by 960, and on a picture of each state.
 */

/** The baselines are drawn on Linux; CI's runners draw text a little differently. */
const CI_RASTERIZATION_DELTA = 0.02;

const redrawn = (page: Page) => page.locator(".share-next");
const today = (page: Page) => page.locator(".present-mode.share-shell");

/** Boards 38 and 76: the shared Play, dark and light. */
async function drawsSharedPlay(page: Page, name: string) {
  await answerShare(page, { outcome: "granted" });
  await page.goto(shareLink("shell=next"));
  const shared = page.getByRole("main", { name: "Share Link" });
  await expect(
    shared.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible();
  await expect(shared.getByText(`1 / 1 · ${TITLE}`)).toBeVisible();

  await pinFonts(page);
  await expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    caret: "hide",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
}

test("draws the shared Play as board 38 under the flag", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The board 38 baseline is drawn in Chromium.",
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await drawsSharedPlay(page, "share-link-board-38.png");
});

test("plays the shared Play and offers nothing to edit", async ({
  page,
}, testInfo) => {
  await answerShare(page, { outcome: "granted" });
  await page.goto(shareLink("shell=next"));

  const shared = page.getByRole("main", { name: "Share Link" });
  await expect(shared).toHaveAttribute("data-layout", "wide");
  await expect(
    shared.getByRole("img", { name: `${PLAY} football play` }),
  ).toBeVisible();
  await expect(shared.getByText(PLAY, { exact: true })).toBeVisible();
  await expect(shared.getByText(`1 / 1 · ${TITLE}`)).toBeVisible();
  await expect(
    shared.getByText("Anyone with this link can view the publication."),
  ).toBeVisible();
  await expect(shared.getByRole("radio", { name: "1×" })).toBeChecked();
  const film = shared.getByRole("link", { name: "Film Reference" });
  await expect(film).toHaveAttribute("href", "https://film.example/week-4");
  await expect(film).toHaveAttribute("rel", /noopener/);

  // A reader gets no editing, no history and none of the Coach's notes.
  for (const name of EDITOR_CONTROLS) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(
      0,
    );
  }
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByText(NOTES)).toHaveCount(0);
  await expect(page.getByText("Notes", { exact: true })).toHaveCount(0);

  // The attached image opens over the page.
  await shared.getByRole("button", { name: "Attached image" }).click();
  const picture = page.getByRole("dialog", { name: "Attached image" });
  await expect(
    picture.getByRole("img", { name: "Attached image" }),
  ).toBeVisible();
  await picture.screenshot({
    path: testInfo.outputPath("share-link-attached-image.png"),
  });
  await page.keyboard.press("Escape");
  await expect(picture).toHaveCount(0);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());

  // Space plays the Play, and the tile stays on while it runs.
  await page.keyboard.press(" ");
  await expect(shared.getByRole("button", { name: "Pause" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press(" ");
  await expect(shared.getByRole("button", { name: "Play" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );

  // A scrub to the end moves the men there, paused; a reset brings them back.
  const field = shared.getByRole("img", { name: `${PLAY} football play` });
  const clock = shared.locator(".share-next-clock");
  await shared.getByRole("slider", { name: "Scrub the play" }).focus();
  await page.keyboard.press("End");
  await expect(clock).toHaveText(/^(\S+) \/ \1$/);
  const end = await field.getAttribute("data-playback-time");
  expect(Number(end)).toBeGreaterThan(0);
  await shared.getByRole("button", { name: "Reset positions" }).click();
  await expect(field).not.toHaveAttribute("data-playback-time", end!);

  await shared.screenshot({
    path: testInfo.outputPath("share-link-played.png"),
    animations: "disabled",
  });
});

test("says why a link opens nothing, in board 40's words", async ({
  page,
}, testInfo) => {
  // Each state is its own page load.
  test.slow();
  const states = [
    ["revoked", "This Share Link has been revoked."],
    ["expired", "This Share Link has expired."],
    ["not-found", "This Share Link is not valid."],
    ["invalid-secret", "This Share Link is not valid."],
  ] as const;

  for (const [outcome, words] of states) {
    await page.unrouteAll();
    await answerShare(page, { outcome });
    await page.goto(shareLink(`shell=next&state=${outcome}`));
    await expect(page.getByRole("alert")).toHaveText(words);
    await expect(redrawn(page)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath(`share-link-${outcome}.png`),
    });
  }

  // The address cut short at the #.
  await page.goto("/s/share_public?cloud=test&shell=next");
  await expect(page.getByRole("alert")).toHaveText(
    "This Share Link needs its full address, including the part after #. Anyone with the complete link can view the publication.",
  );
  await page.screenshot({
    path: testInfo.outputPath("share-link-missing-secret.png"),
  });

  // While the publication loads.
  let release = () => {};
  await page.unrouteAll();
  await answerShare(page, {
    outcome: "held",
    release: new Promise<void>((resolve) => {
      release = resolve;
    }),
  });
  await page.goto(shareLink("shell=next&state=opening"));
  const opening = page.locator("main[aria-busy='true']");
  await expect(opening).toHaveText("Opening the publication…");
  await page.screenshot({
    path: testInfo.outputPath("share-link-opening.png"),
    animations: "disabled",
  });
  release();
  await expect(page.getByRole("alert")).toHaveText(
    "This Share Link is not valid.",
  );
});

/** Boards 40 and 78: a revoked link, dark and light. */
async function drawsRevoked(page: Page, name: string) {
  await answerShare(page, { outcome: "revoked" });
  await page.goto(shareLink("shell=next"));
  await expect(page.getByRole("alert")).toHaveText(
    "This Share Link has been revoked.",
  );
  await pinFonts(page);
  await expect(page).toHaveScreenshot(name, {
    animations: "disabled",
    maxDiffPixelRatio: process.env.CI ? CI_RASTERIZATION_DELTA : 0,
  });
}

test("draws a revoked link as board 40 does", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "chromium",
    "The revoked baseline is drawn in Chromium.",
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await drawsRevoked(page, "share-link-revoked.png");
});

test.describe("in the light theme", () => {
  test.use({ colorScheme: "light" });

  test("draws the shared Play as board 76, board 38 in light", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "The board 76 baseline is drawn in Chromium.",
    );
    await drawsSharedPlay(page, "share-link-board-76.png");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("draws a revoked link as board 78 does, board 40 in light", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "The board 78 baseline is drawn in Chromium.",
    );
    await drawsRevoked(page, "share-link-revoked-board-78.png");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });
});

test("opens today's page without the flag and the redrawn one with it", async ({
  page: fixturePage,
}, testInfo) => {
  // Five page loads.
  test.slow();
  // The flag is what this test turns on and off, so in the new shell's run
  // it opens a tab of its own, whose addresses are left as written.
  const page =
    shellUnderTest === "next"
      ? await fixturePage.context().newPage()
      : fixturePage;
  await answerShare(page, { outcome: "granted" });

  await page.goto(shareLink());
  await expect(today(page)).toBeVisible();
  await expect(today(page).getByText(PLAY, { exact: true })).toBeVisible();
  await expect(redrawn(page)).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("share-link-today.png"),
  });

  await page.goto(shareLink("shell=next"));
  await expect(redrawn(page)).toBeVisible();
  await expect(redrawn(page).getByText(PLAY, { exact: true })).toBeVisible();
  await expect(today(page)).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("share-link-redrawn.png"),
  });

  // The device remembers the flag, as the editor's shell does.
  await page.goto(shareLink("state=remembered"));
  await expect(redrawn(page)).toBeVisible();

  // `?shell=old` turns the flag off again.
  await page.goto(shareLink("shell=old"));
  await expect(today(page)).toBeVisible();
  await expect(redrawn(page)).toHaveCount(0);

  // Today's page states a revoked link the way it always has.
  await page.unrouteAll();
  await answerShare(page, { outcome: "revoked" });
  await page.goto(shareLink("state=revoked"));
  await expect(page.getByRole("alert")).toHaveText(
    "This Share Link has been revoked.",
  );
  await expect(redrawn(page)).toHaveCount(0);
});
