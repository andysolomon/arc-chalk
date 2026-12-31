---
status: accepted
amends: 0019-convex-cloud-backend
amended_by: 0100-a-coachs-cloud-copy-is-a-durable-object, 0101-coaches-sign-in-with-google, 0104-vercel-is-switched-off-first, 0111-a-release-deploys-itself
---

# Chalk moves to Cloudflare (amends ADR 0019)

Vercel hosts Chalk's web app. Convex holds the cloud copy of a Coach's Plays, his Share Links and the record of each image. The images themselves are already in Cloudflare R2, and Clerk signs a Coach in. The owner's other apps run on Cloudflare, each as an Alchemy stack in its own repository, with secrets in Infisical and account setup in `andysolomon/platform`. Chalk is the exception, and it costs two things. Nobody deploys Convex's functions but a person at a terminal, so a change to sync waits for that person. Chalk's secrets and its deploy token sit in two more dashboards. Product request (2026-12-24): move Chalk to Cloudflare and use the tools Cloudflare has.

## Decision

**Chalk runs on Cloudflare, described by one Alchemy stack in this repository.** `alchemy.run.ts` names every Cloudflare resource Chalk has. The stack keeps its state in the shared state store of account `c0457f4f00b91d97692833320c5d21eb`, and reads its secrets from the Infisical project `platform`, folder `/arc-chalk`.

**The move has four steps, and Chalk works after each one.**

1. A Worker serves the web app's build. It answers at its own address beside Vercel, and it still talks to Convex. This step adds the stack.
2. Sync moves. Each Coach gets one Durable Object that holds his cloud copy in SQLite. The sync engine in `packages/sync` runs inside it against a new `ReplicaStore`, the way it runs inside a Convex mutation today. The Worker checks the Coach's Clerk token and passes each request to his Durable Object. The app reaches it through the `CloudReplica` port it already has.
3. Share Links and images move. D1 holds the links and what they publish. The Worker reads and writes the R2 bucket through a binding, so Chalk stops signing R2 addresses.
4. The cloud copies come over from Convex, Coaches move to the new address, and Convex and Vercel are switched off.

**Clerk stays.** Cloudflare has no sign-in service for an app's own users. The Worker checks a Clerk token the way Convex does.

**A deploy is a plan somebody read.** `bun run cf:plan` shows what would change and `bun run cf:deploy` applies it. Until step 4, the Release workflow keeps deploying to Vercel.

## Considered Options

- **Stay on Vercel and Convex.** Nothing moves, and sync changes keep waiting on a hand deploy. Rejected by the product request.
- **D1 for the cloud copy.** One database for every Coach is simple to query. The sync engine reads and then writes inside one transaction, and D1 has no transaction that spans both. A Durable Object runs one request at a time over its own SQLite, which is the guarantee a Convex mutation gives the engine now.
- **Cloudflare Pages for the web app.** Cloudflare builds new sites on Workers, and the same Worker can answer sync requests in step 2.
- **Move everything in one step.** The switch of address and the copy of data would land with three new services at once. Four steps let each one be checked on its own.

## Consequences

- A Coach's Plays live in his browser under the address he opened Chalk at. At a new address the same browser starts empty. A signed-in Coach gets his Plays back from the cloud. His Playbook names, Play groups and Game Plans do not sync today, and a Coach who never signed in has no cloud copy. Step 4 cannot start until a later ADR says how a Coach carries his device's data to the new address.
- The share page's security headers are written twice until step 4, in `vercel.json` and in `alchemy.run.ts`. Change both together.
- Cloudflare answers `/share.html` with a redirect to `/share`, where Vercel serves the file. A Share Link's address is `/s/<id>` on both.
- A deploy needs a Cloudflare sign-in and an Infisical sign-in on the machine that runs it. `andysolomon/platform` says how to set both up.
- Steps 2 and 3 change files the sync model covers, so each follows `verify-sync` before its pull request.
- Play groups reach a Coach's other device in step 2, as a new kind of record the Durable Object stores. Convex does not get the change.
