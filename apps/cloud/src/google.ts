import { createRemoteJWKSet, jwtVerify } from "jose";

import type { Identity } from "./coaches";
import { HttpError, type Env } from "./env";

/** Where Google publishes the keys that sign its ID tokens. */
const GOOGLE_KEYS = new URL("https://www.googleapis.com/oauth2/v3/certs");
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

const keys = createRemoteJWKSet(GOOGLE_KEYS);

/**
 * Checks the ID token Google's sign-in button gave the browser: signed by
 * Google's key, issued by Google, made for Chalk's OAuth client, not
 * expired, and for an email Google has verified. Anything else is 401, with
 * no word on which check failed.
 */
export async function googleIdentity(
  credential: string,
  env: Env,
): Promise<Identity> {
  const clientId = env.GOOGLE_CLIENT_ID;
  if (!clientId) throw new HttpError(503, "Sign-in is not set up.");
  try {
    const { payload } = await jwtVerify(credential, keys, {
      issuer: GOOGLE_ISSUERS,
      audience: clientId,
      algorithms: ["RS256"],
    });
    if (typeof payload.sub !== "string" || payload.sub === "") {
      throw new Error("The token names no one.");
    }
    if (payload.email_verified !== true) {
      throw new Error("Google has not verified this email.");
    }
    return {
      provider: "google",
      subject: payload.sub,
      emailVerified: true,
      ...(typeof payload.email === "string" ? { email: payload.email } : {}),
      ...(typeof payload.name === "string" ? { name: payload.name } : {}),
    };
  } catch {
    throw new HttpError(401, "Not authenticated");
  }
}
