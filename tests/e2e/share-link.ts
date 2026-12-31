import { createSharePublication, type SharePublication } from "@chalk/domain";
import { offensiveStickThunderPlay } from "@chalk/test-fixtures";
import type { Page, Route } from "@playwright/test";

/**
 * The Share Link page under test. The dev server's test cloud
 * (`?cloud=test`) sends each share call to `/__test-cloud/<call>`, and
 * `answerShare` answers it with fixed data, so a rerun draws the same page.
 */

export const SECRET = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
export const PLAY = "Stick — Thunder";
export const TITLE = "Week 4 install";
/** The Play's notes. A Share Link never publishes them. */
export const NOTES = "take the flat if the corner widens";

/** A one-pixel PNG, so the attached image loads without a network. */
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

export const publication = createSharePublication({
  id: "publication_week_4",
  title: TITLE,
  publishedAtMs: 1_764_460_800_000,
  entries: [
    {
      id: "entry_stick_thunder",
      playRevisionId: "revision_stick_thunder",
      play: {
        ...offensiveStickThunderPlay,
        attachments: [
          {
            id: "attachment_cover",
            hash: "a".repeat(64),
            mimeType: "image/png",
            width: 1,
            height: 1,
            byteLength: 68,
          },
        ],
        filmReferences: [
          { id: "film_cut_up", url: "https://film.example/week-4" },
        ],
      },
    },
  ],
  presentation: { fieldStyle: "lines", playback: true, downloads: [] },
});

export type ShareAnswer =
  | { readonly outcome: "granted" }
  | { readonly outcome: "revoked" | "expired" | "invalid-secret" | "not-found" }
  | { readonly outcome: "held"; readonly release: Promise<void> };

/** Answers the page's share calls with `answer`, sharing `shared`. */
export async function answerShare(
  page: Page,
  answer: ShareAnswer,
  shared: SharePublication = publication,
) {
  await page.route("**/__test-cloud/sharesOpen", async (route: Route) => {
    if (answer.outcome === "held") {
      await answer.release;
      await route.fulfill({ json: { outcome: "not-found" } });
      return;
    }
    await route.fulfill({
      json:
        answer.outcome === "granted"
          ? { outcome: "granted", publicationJson: JSON.stringify(shared) }
          : { outcome: answer.outcome },
    });
  });
  await page.route("**/__test-cloud/shareAttachment", (route: Route) =>
    route.fulfill({ json: { url: PIXEL } }),
  );
}

/** The link a Coach sends, with the test cloud on and `query` added. */
export function shareLink(query = ""): string {
  return `/s/share_public?cloud=test${query ? `&${query}` : ""}#${SECRET}`;
}

/** Geist is not bundled, so a baseline pins a font both Linux machines have. */
export async function pinFonts(page: Page) {
  await page.addStyleTag({
    content: `:root, [data-theme] { --font-sans: "Liberation Sans", sans-serif; --font-mono: "Liberation Mono", monospace; }`,
  });
}

/** What the editor offers and a Share Link must not. */
export const EDITOR_CONTROLS = [
  "Undo",
  "Redo",
  "Snapshots…",
  "Share",
  "Present",
  "Delete",
] as const;
