---
status: accepted
amends: 0099-chalk-moves-to-cloudflare
amended_by: 0111-a-release-deploys-itself
---

# Vercel is switched off first (amends ADR 0099)

ADR 0099 kept Vercel until the last step of the move, after Share Links and images had left Convex. Since 2026-12-25 Chalk on Cloudflare has Google sign-in and sync. The Vercel build never had a Google client ID, a Clerk key or a Convex address, so it has no sign-in, no sync and no working Share Links. Two production addresses mean two deploys for each change, and a Coach who opens the old one draws Plays that never sync.

## Decision

**Production is `https://arc-chalk.andrewsolomon-edu.workers.dev`.** `vercel.json` and the Release workflow's Vercel job are gone. The share page's security headers and the `/s/<id>` address are written once, in `alchemy.run.ts`.

**A person deploys production.** The Release workflow makes the tag and the GitHub Release. Someone then reads `bun run cf:plan` and runs `bun run cf:deploy`. This holds until CI has a Cloudflare token scoped to Chalk.

**A backup file carries a device's Plays to the new address.** The Coach saves one under Settings, Account, "Backup" at the old address and restores it at the new one. This has to happen before the Vercel project is deleted. Andrew has no Plays at the old address to keep (2026-12-25).

## Considered Options

- **Deploy to Cloudflare from the Release workflow now.** GitHub would need a Cloudflare token and an Infisical identity, and this repository has neither. Until it does, the workflow would fail on each release.
- **Keep the old address up with a redirect to the new one.** A redirect also hides the old address's Plays, because the page that can read them no longer opens.
- **Keep both until Share Links and images move.** Neither works on the Vercel build, so waiting keeps nothing working.

## Consequences

- Plays drawn at `https://arc-chalk.vercel.app` are stored in that browser under that address, and no server has a copy. Once the Vercel project is deleted, a Coach may not be able to reach them. A device with Chalk installed may still open it offline from its own cache, but that is not a way to keep Plays.
- A backup holds Playbooks, Plays with their history, concepts, formations, Game Plans and settings. It does not hold image files.
- Plays restored from a backup sync to the Coach's other devices once he signs in (ADR 0107).
- A merged `feat` or `fix` is not live until someone deploys it.
- Pull requests no longer get a preview address.
- Convex still holds the code for Share Links and images.
