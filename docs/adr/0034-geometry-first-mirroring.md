---
status: accepted
---

# Mirror geometry without changing role labels

Chalk mirrors Play geometry across field center without guessing that football role labels should change. Formations may define explicit left/right role pairs.

## Consequences

- Mirroring negates canonical `lateralYards` coordinates while preserving canonical `depthYards` coordinates and animation times.
- Coaches may mirror the entire Play or the current selection.
- Players, MovementPaths, zones, landmarks, and annotation anchors participate in the geometric transform.
- Text positions and alignment mirror, but glyphs remain readable and are not reflected.
- A Formation may define explicit role pairs such as `LT ↔ RT`, `LWR ↔ RWR`, or `LCB ↔ RCB`.
- The operation is one undoable domain transaction.
- Mirroring the same scope twice must reproduce the original canonical document exactly, including stable IDs and timing.

