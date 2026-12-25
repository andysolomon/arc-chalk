# Chalk

Chalk is a local-first football play editor and Playbook for an individual coach.

The production app is a parity-first reimplementation of the design- and feature-complete `Chalk Football Play Editor-2/Chalk Play Editor.dc.html`. Internal architecture may change; the Coach-facing design, workflows, controls, shortcuts, interactions, and outputs may not change without an approved parity exception.

## Local development

Requirements: Bun 1.2.19 or newer.

```sh
bun install
cp .env.example .env.local
bun run dev
```

The editor is then available at `http://127.0.0.1:4173` and does not require a network service to open.

Clerk and Convex are optional. Leave `VITE_CLERK_PUBLISHABLE_KEY` and `VITE_CONVEX_URL` empty to edit entirely on this device. When both are set, Account in the More menu offers invitation-only email codes and optional passkeys; local save and undo keep working signed out or offline. Cloud coding agents should set `CONVEX_AGENT_MODE=anonymous` and use `npx convex dev` for an isolated development deployment. Never use `npx convex deploy` during development — that command is for production only.

Useful checks:

```sh
bun run check
bun run test:watch
bun run check:boundaries
bun run test:parity
```

`bun run capture:parity` deliberately updates the canonical prototype screenshots. Use it only after confirming that the restored original is the intended source state; ordinary verification uses `bun run test:parity` and fails on visual drift.

## Workspace boundaries

- `apps/web` — Vite, React, routing, application composition, and PWA shell
- `packages/domain` — framework-free football documents and commands
- `packages/contracts` — versioned cloud and publication boundaries
- `packages/editor` — tools, selection, gestures, and playback coordination
- `packages/render` — yard geometry, path sampling, and deterministic scenes
- `packages/local-db` — IndexedDB/Dexie repositories and migrations
- `packages/sync` — durable Convex synchronization orchestration
- `packages/exports` — authoritative coaching outputs
- `packages/test-fixtures` — representative, migration, output, and scale fixtures
- `convex` — cloud replica and server functions

Dependency direction is checked in CI-ready form with `bun run check:boundaries`.

## Versioning and commits

The primary development branch is `main`. Commit messages follow Conventional Commits:

```text
fix: correct route endpoint placement
feat(editor): add choice-route branches
feat!: replace an incompatible document contract
```

`fix` releases a patch, `feat` releases a minor, and a `BREAKING CHANGE` or `!` releases a major version. semantic-release analyzes commits on `main`, creates the authoritative Git tag and GitHub Release notes, and does not publish this private workspace to npm or write release commits back to protected `main`.

When that publish creates a version, the release workflow deploys the same commit to Vercel production at `https://arc-chalk.vercel.app`. Vercel's Git production branch stays `production`, and this workflow is the production promotion.

Validate release calculation without publishing:

```sh
GH_TOKEN=$(gh auth token) bun run release:dry-run
```

## Cloudflare

Chalk is moving to Cloudflare in four steps (ADR 0099). `alchemy.run.ts` is an Alchemy stack with one Worker. It serves the web app's build, and it answers `/api/*` with Chalk's cloud from `apps/cloud`, where each Coach's cloud copy is a Durable Object (ADR 0100). The app does not sync with that Worker yet. Vercel stays the production address until the last step.

The stack keeps its state in the Cloudflare account's shared state store and reads the Infisical project `platform`, folder `/arc-chalk`. Sign this machine in to both first, as `profiles.md` in `andysolomon/platform` describes:

```sh
bunx alchemy profile edit --add Cloudflare
bunx alchemy profile edit --add Infisical
```

Then read a plan before you deploy it:

```sh
bun run cf:plan      # what would change in the prod stage
bun run cf:deploy    # build, then deploy the prod stage
```

Any other stage gets its own Worker with a generated name, for a trial that leaves `prod` alone: `bunx alchemy deploy alchemy.run.ts --stage <name>`, and `bunx alchemy destroy alchemy.run.ts --stage <name>` to take it down.

| Infisical key                       | Passed to the build as                       | Notes                                                                  |
| ----------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------- |
| `ARC_CHALK_CONVEX_URL`              | `VITE_CONVEX_URL`                            | Public. Leave it out and the build edits on this device only.          |
| `ARC_CHALK_CLERK_PUBLISHABLE_KEY`   | `VITE_CLERK_PUBLISHABLE_KEY`                 | Public. Sign-in needs both keys.                                       |
| `ARC_CHALK_CLERK_JWT_ISSUER_DOMAIN` | the Worker binding `CLERK_JWT_ISSUER_DOMAIN` | Public. Clerk's issuer. Without it the Worker refuses every sync call. |

The names carry the app's prefix because `andysolomon/platform` reads every folder as one list of names.
