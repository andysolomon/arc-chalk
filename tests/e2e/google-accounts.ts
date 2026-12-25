import type { BrowserContext, Page } from "@playwright/test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";

import { startLocalCloud, type LocalCloud } from "../cloud/local-cloud";
import { expect } from "./fixtures";
import { answerGoogle } from "./google-sign-in";
import { openSettingsPage } from "./next-chrome";
import { startWorkerApp } from "./worker-app";

/**
 * Chalk with its real Worker, and Google accounts to sign in with. Google is
 * the one part that is not real: `answerGoogle` draws the button, and the
 * token is signed with a key the Worker was told is Google's.
 */

const CLIENT_ID = "chalk-spec.apps.googleusercontent.com";

export interface Account {
  readonly subject: string;
  readonly email: string;
}

export const COACH: Account = {
  subject: "1000001",
  email: "coach@example.com",
};

export const OTHER_COACH: Account = {
  subject: "1000002",
  email: "other@example.com",
};

/** Chalk with its Worker, and the credential Google gives each account. */
export async function startChalk() {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const cloud: LocalCloud = await startLocalCloud({
    testAuth: false,
    googleClientId: CLIENT_ID,
    googleKeys: {
      keys: [{ ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" }],
    },
  });
  const app = await startWorkerApp(cloud, CLIENT_ID);
  /** Google's answer for this account, for the client the page named. */
  const credential = (account: Account, clientId: string) =>
    new SignJWT({
      email: account.email,
      email_verified: true,
      name: "Coach Example",
    })
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setSubject(account.subject)
      .setIssuer("https://accounts.google.com")
      .setAudience(clientId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
  return {
    cloud,
    origin: app.origin,
    credential,
    close: async () => {
      await app.close();
      await cloud.dispose();
    },
  };
}

export type Chalk = Awaited<ReturnType<typeof startChalk>>;

/** A device on Chalk. Google answers for the account it `chooses` now. */
export async function openDevice(
  context: BrowserContext,
  chalk: Chalk,
  chooses: { account: Account } = { account: COACH },
) {
  await context.addInitScript(() => {
    if (window !== window.top) return;
    // Thanksgiving week tints the shell (ADR 0082); pin it off.
    sessionStorage.setItem("chalk.season", "none");
  });
  await answerGoogle(context, (clientId) =>
    chalk.credential(chooses.account, clientId),
  );
  const page = await context.newPage();
  await page.goto(`${chalk.origin}/?seed=starter`);
  await expect(
    page.getByRole("img", { name: "Stick — Thunder football play" }),
  ).toBeVisible({ timeout: 60_000 });
  return page;
}

export async function openAccount(page: Page) {
  const settings = await openSettingsPage(page, "Account");
  return {
    sync: settings.getByRole("region", { name: "Cloud sync" }),
    close: async () => {
      await page.keyboard.press("Escape");
      await expect(settings).toBeHidden();
    },
  };
}

export async function signIn(page: Page, account: Account = COACH) {
  const { sync, close } = await openAccount(page);
  await sync.getByRole("button", { name: "Sign in with Google" }).click();
  await expect(sync).toContainText(
    `Signed in as ${account.email}. Cloud sync is synced.`,
    { timeout: 15_000 },
  );
  await close();
}
