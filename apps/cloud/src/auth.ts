import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

import { HttpError, type Env } from "./env";

/** Who a request is from, as Clerk's token says. */
export interface Caller {
  /** "<issuer>|<subject>", the value Convex filed a Coach under. */
  readonly tokenIdentifier: string;
  readonly subject: string;
  readonly email?: string;
}

const TEST_ISSUER = "https://test.invalid";
const keySets = new Map<string, JWTVerifyGetKey>();

function keysOf(issuer: string): JWTVerifyGetKey {
  let keys = keySets.get(issuer);
  if (keys === undefined) {
    keys = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
    keySets.set(issuer, keys);
  }
  return keys;
}

function bearer(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer (\S+)$/.exec(header);
  if (match?.[1] === undefined) throw new HttpError(401, "Not authenticated");
  return match[1];
}

/**
 * Checks the request's Clerk token: signed by the issuer's key, issued by
 * that issuer and not expired. A session token names the address it was
 * made for as `azp`, and that must be the address this request came to, so
 * a token made for another site is refused here. When the Worker is given
 * an audience, the token must name it too. Anything else is 401.
 */
export async function authenticate(
  request: Request,
  env: Env,
): Promise<Caller> {
  const token = bearer(request);
  if (env.CHALK_TEST_AUTH === "on") {
    const subject = /^test\.([A-Za-z0-9_]{1,64})$/.exec(token)?.[1];
    if (subject !== undefined) {
      return { tokenIdentifier: `${TEST_ISSUER}|${subject}`, subject };
    }
  }
  const issuer = env.CLERK_JWT_ISSUER_DOMAIN?.replace(/\/+$/, "");
  if (!issuer) throw new HttpError(401, "Not authenticated");
  try {
    const { payload } = await jwtVerify(token, keysOf(issuer), {
      issuer,
      ...(env.CLERK_JWT_AUDIENCE ? { audience: env.CLERK_JWT_AUDIENCE } : {}),
      algorithms: ["RS256"],
    });
    if (typeof payload.sub !== "string" || payload.sub === "") {
      throw new HttpError(401, "Not authenticated");
    }
    if (
      payload.azp !== undefined &&
      payload.azp !== new URL(request.url).origin
    ) {
      throw new HttpError(401, "Not authenticated");
    }
    return {
      tokenIdentifier: `${issuer}|${payload.sub}`,
      subject: payload.sub,
      ...(typeof payload.email === "string" ? { email: payload.email } : {}),
    };
  } catch {
    throw new HttpError(401, "Not authenticated");
  }
}
