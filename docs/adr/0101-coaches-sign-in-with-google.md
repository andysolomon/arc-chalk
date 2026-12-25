---
status: accepted
amends: 0099-chalk-moves-to-cloudflare, 0100-a-coachs-cloud-copy-is-a-durable-object
amended_by: 0103-each-account-has-its-own-database-on-a-device
---

# Coaches sign in with Google, and the Worker keeps the session (amends ADRs 0099 and 0100)

ADR 0099 kept Clerk for sign-in. The build at arc-chalk.vercel.app carries no Clerk key and no Convex address, so production Chalk has never signed a Coach in or synced a Play. There is no Clerk instance to keep. Product decision (2026-12-25): do not use Clerk. Sign Coaches in with Google, through an OAuth client in the owner's Google Cloud account.

## Decision

**A Coach proves who he is with Google.** Google's sign-in button gives the browser an ID token. The browser sends it to `POST /api/auth/google`. The Worker checks that Google signed it, that it was made for Chalk's OAuth client, that it has not expired and that Google has verified the email. The client ID is public and is the only setting sign-in needs. It is the Infisical key `ARC_CHALK_GOOGLE_CLIENT_ID`.

**The Worker keeps its own session.** A Google token lasts an hour. After checking one, the Worker gives the device a cookie, `__Host-chalk_session`, that holds 32 random bytes and lasts 30 days. A session past half its life is renewed when it is used. D1 stores the SHA-256 of the cookie's value and nothing else about it, so a copy of the table signs no one in. A browser keeps the cookie from script, sends it only over https and only to Chalk's address.

**Every call after sign-in carries the cookie and nothing from Google.** Sync reads the Coach id from the session. Adding or replacing a way to sign in does not touch sync.

**A Coach and his sign-in are separate rows.** `coaches` holds the Coach id. `identities` ties a provider and that provider's subject to a Coach. `sessions` holds his signed-in devices. A second way to sign in is a new row in `identities`. The key is the provider's subject, never an email, so two accounts that share an email are two Coaches.

**A POST must come from one of Chalk's pages.** The Worker refuses a POST whose `Origin` is not its own address. The cookie is `SameSite=Lax`, so a browser would not send it from another site anyway. The check is a second lock.

**A Coach can sign one device out, or all of them.** `POST /api/auth/sign-out` ends this device's session. `POST /api/auth/sign-out-everywhere` ends every session the Coach has.

**A spec signs in at `/api/auth/test`.** The address exists only on a Worker started with `CHALK_TEST_AUTH` set to "on", which the stack never sets. It gives a real session, so specs use the same cookie a Coach does.

## Considered Options

- **Clerk.** It would have signed Coaches in with no code here. It is one more service and one more dashboard, and it charges by the Coach past its free tier. The owner chose to leave it.
- **Google Cloud's Identity Platform.** It adds email links and other providers. It also puts the Firebase SDK in the app and a second token to refresh. The Worker's check is nearly the same for both, so Chalk can add it later behind the same session.
- **A signed cookie with no table.** The Worker would not read D1 on each call. It could not sign a device out before the cookie expired, and it would need a signing key kept secret. A read of one row by its key is cheap, and sync already read D1 on each call.
- **Send the Google token with every call.** It expires in an hour, and the browser would have to ask Google for another.

## Consequences

- A Coach needs a Google account. One whose school blocks apps it has not approved needs a personal account until Chalk has a second way to sign in.
- Somebody must create the OAuth client by hand in the Google Cloud console and list each address Chalk is served at as an authorised JavaScript origin.
- Chalk now owns what Clerk would have: ending sessions, deleting an account, and joining two sign-ins to one Coach when there are two.
- The stack no longer reads the Clerk keys or the Convex address. A build on Cloudflare never talks to either. ADR 0099's fourth step loses its copy from Convex, since Convex holds no Coach's data.
- `/api/coach` and the bearer token of ADR 0100 are gone. The change that points the app at the Worker removes the app's Clerk code and its Convex sync client. Share Links stay on Convex until ADR 0099's third step.
- A device learns of another device's change by asking the Worker for its head, about every 15 seconds while Chalk is on screen. A head the Worker pushes is later work.
- `andysolomon/arc-auth` is being built from this design for the owner's other apps. Chalk can move onto it when it is ready, since the tables and the cookie are the same shape.
