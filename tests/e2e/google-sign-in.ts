import type { BrowserContext, Page } from "@playwright/test";

/**
 * Google Identity Services for the specs, which never reach Google. The page
 * asks for Google's script and gets this one: `renderButton` draws a plain
 * button at the size Google draws its own, and a press hands the page the
 * credential the spec gives for the client the page named.
 */
const SCRIPT = `(() => {
  let config;
  window.google = {
    accounts: {
      id: {
        initialize(given) {
          config = given;
        },
        renderButton(parent, options) {
          const dark = options.theme === "filled_black";
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = "Sign in with Google";
          button.style.cssText =
            "display:block;box-sizing:border-box;height:40px;padding:0 12px;border-radius:4px;font:500 14px sans-serif;" +
            "width:" + (options.width ? options.width + "px" : "auto") + ";" +
            (dark
              ? "background:#202124;color:#e8eaed;border:1px solid #202124"
              : "background:#fff;color:#3c4043;border:1px solid #dadce0");
          button.addEventListener("click", async () => {
            const credential = await window.chalkSpecCredential(config.client_id);
            config.callback({ credential });
          });
          parent.append(button);
        },
      },
    },
  };
})();`;

export const GOOGLE_SCRIPT = "https://accounts.google.com/gsi/client";

export async function answerGoogle(
  target: Page | BrowserContext,
  credential: (clientId: string) => string | Promise<string>,
): Promise<void> {
  await target.exposeFunction("chalkSpecCredential", credential);
  await target.route(GOOGLE_SCRIPT, (route) =>
    route.fulfill({ contentType: "text/javascript", body: SCRIPT }),
  );
}
