---
name: formal-chalk
description: Checks Chalk's formal claims against the real code. Today that is one claim, checked with property tests on the real combinePlayDocuments: that "Save combined Play" in the Conflict Inbox keeps the Coach's version, keeps what he picked, keeps each picked note and assignment on the route it was written for, and saves. Use after a change to packages/sync/src/combine.ts, the Conflict Inbox's combine, or the Play schema's reference rules, when a claim is stale, or before promising that combining two versions loses nothing.
---

# Formal claims of Chalk

Run from the repository root.

```bash
bun install
F=.agents/skills/formal-chalk/scripts/formal.mjs
node $F verify           # every claim and every break, about six minutes
```

| Claim | Promise | Checked with |
|---|---|---|
| `combine-keeps-play-whole` | "Save combined Play" gives a Play that keeps everything on the version the Coach kept, holds every item he picked from the other version, attached to what it was attached to there, and is accepted when saved. | Property tests with fast-check on the real `combinePlayDocuments`: 1,000 generated cases for each of 7 properties, seed 7. Both versions are made with the editor's own commands. |

`node $F show` prints what each claim assumes and leaves out. Read that before you repeat a promise to anyone.

The models in `models/` are checked by `bun run check:models` and the `verify-*` skills, not by this one.

## What it needs

Bun 1.4 or later on the `PATH`, and `bun install` run in the repository. The claim runs `run.sh`, which runs `run.ts` with Bun so the workspace's TypeScript loads as it is. No database, browser or network.

## After a change

```bash
node $F check                               # which claims the change made stale
node $F verify combine-keeps-play-whole
FC_RUNS=5000 FC_SEED=42 node $F run combine-keeps-play-whole   # more cases, another seed
```

- `FAIL` on `run`: a property that held no longer holds. The output names the property, what is wrong, and the shrunk case as the edits on each device and the picks. Replay it with `combinePlayDocuments` before you change anything.
- `STALE`: read the diff it names. Update the properties or the claim if they no longer describe the code, run `verify`, then `node $F sync combine-keeps-play-whole`. Sync only what you confirmed.

The properties live in `tests/sync/combine-properties.ts`, the one copy. `bun run test` runs all seven with 150 cases each, and the shrunk case of each bug the claim found as a plain example.

A break's `find` text must be in the code once. When the code around it changes, write the break again so that it makes the same mistake.

## Limits

The generator makes Plays with ten kinds of edit from two starting Plays, "Stick — Thunder" and "Cover 3 — Nickel Fire". It never reapplies a formation or a concept, or mirrors a Play. The claim runs the combine, not the Inbox, so its wiring of picks into the combine and the revision sync records as the parent are not covered. A pick whose man or route is on neither the version he keeps nor his picks is left out on purpose, and the Coach is not told. An assignment action aimed at a man is never generated. A route that is the same on both versions is drawn twice when picked.
