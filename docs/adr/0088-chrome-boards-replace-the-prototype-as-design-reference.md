---
status: accepted
---

# The chrome boards replace the prototype as the design reference

`Chalk Play Editor.dc.html` was the canonical visual and behavioral specification, and any departure from it was a product-owner exception. The redesign in spec #280 moves controls and merges them across 45 boards that draw Chalk on a desktop, an iPad and an iPhone, so the prototype can no longer say where things live or how they look. On 2026-11-30 the product owner split the old rule in two. The boards in `docs/design/paper-chrome-overhaul/` are the canonical design. The prototype stays the canonical list of features: a redesign may move a control or merge two into one, but dropping a feature is still a product-owner exception.

## Considered Options

- Retire the prototype entirely and let the boards define behavior too. Rejected: nothing would catch a feature lost in a redraw.
- Keep the old rule and treat every redesign story as an exception. Rejected: 22 stories of standing exceptions is the rule, not an exception.

## Consequences

- The flip story (#302) checks every row of `docs/original-prototype-parity-matrix.md` against the new shell, so each feature has a home before the old shell is deleted.
- Existing UI text still stays as it is (AGENTS.md); the boards use the labels the app shows today.
