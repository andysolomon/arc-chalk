---
status: accepted
amends: 0099-chalk-moves-to-cloudflare, 0104-vercel-is-switched-off-first
---

# A release deploys itself (amends ADR 0099 and ADR 0104)

ADR 0104 left each deploy to a person until GitHub had a Cloudflare token scoped to Chalk. Such a token cannot run the deploy. Alchemy keeps its state for every app of the account in one store, and it reads that store's password through the account's Secrets Store. A token that can do so reaches the owner's other apps too. The Infisical plan cannot limit an identity to one folder either, so GitHub would have been able to read every key in the project `platform`. This repository is public.

## Decision

**A timer on the machine `omarchy` deploys each release.** Every five minutes it looks for a `v1.2.3` tag on `main` that is newer than the one it last saw live. It checks out that tag, plans, deploys and looks at the site. It uses the sign-ins that machine already deployed with. GitHub holds no key.

**A plan is read by a script, and a dangerous one waits for a person.** An app change updates the Worker and its build, and may give the Worker a new binding. The script holds any other plan: one that deletes, replaces or unbinds, one that would make the Worker or the table of Coaches anew, and one that touches `Coaches`, `COACH_REPLICA`, `DB` or the Google client ID. A plan the script cannot read to the end is held too. This replaces ADR 0099's rule that somebody reads every plan.

**A stopped deploy opens an issue** titled "Production deploy needs a person". It names the release and what stopped it, and leaves out the log, because the issue is public. It closes once the newest release is live. A failed deploy is tried again, three times in a row and then once an hour, and the third failure opens the issue.

## Considered Options

- **Deploy from the Release workflow with a token for the whole account.** It works while the laptop is off. A leaked token could change or delete every app in the account.
- **Deploy only the Worker's code from GitHub.** Cloudflare can scope a token to one Worker. The bindings and the Durable Object's class would then be written down twice, and a wrong copy can cut Coaches off from their Plays.
- **A state store of Chalk's own.** Reading it still goes through the account's Secrets Store.
- **A GitHub runner on `omarchy`.** GitHub advises against a self-hosted runner on a public repository, because a pull request can run code on it.

## Consequences

- Merging a `feat`, `fix` or `perf` puts it live within about ten minutes. The Merge Gate is the last check before that.
- Nothing deploys while `omarchy` is off or asleep. The timer catches up when it wakes.
- Whoever can merge to `main` can run code on `omarchy`, because the release's build runs there. The hand deploys had the same reach.
- A release that changes the database waits for a person, even when the change only adds a column.
