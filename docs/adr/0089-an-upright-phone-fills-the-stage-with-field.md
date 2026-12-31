---
status: accepted
---

# An upright phone fills the stage with field

The editor draws into one 1000 × 620 frame, and the camera always kept that proportion. On a phone held upright the stage is much taller than that, so the field was limited by the stage's width and sat in the middle with empty bands above and below it. In the new shell at 390 × 844 the field took 231 of the stage's 518 px of height. More than half the card showed nothing (#172).

Making the field larger does not fix it. A stock formation spans about 85% of the field's width, so cropping in far enough to fill the height pushes the wide receivers off the glass. On 2026-12-05 the product owner chose to fill the stage with field instead.

## Decision

**The camera takes the stage's proportion on an upright phone.** When the phone workspace's stage is taller than 620 for each 1000 of width, the field's box fills the card. The camera's height then follows the box, not the frame. A Fit still shows the whole frame across, so the men are drawn at the size the letterbox gave them. The extra height splits evenly above and below the frame. Zoom, pan, Fit to selection and the map all use the same proportion (`CameraFrame.viewAspect` in `packages/editor/src/camera.ts`).

**The bands are field.** The paper covers the Fit camera, and on a Full field or Playbook page the yard lines, sidelines, hashes and numbers reach the top and bottom of the card. A Half field and a Scout card keep their own windows.

**Held sideways, nothing changes.** That stage is wider than the frame, so it keeps the letterbox.

This amends ADR 0055. A screen that becomes a phone still starts from the whole field, and on an upright phone the whole field now fills the card.

## Considered Options

- Fit the camera to the Play when the phone layout opens. Rejected: the men grow only about 15%, and the bands stay.
- Crop to the box, about −10 to +20 yards from hash to hash. Rejected: the wide receivers start off the glass until the Coach pans.
- Size the stage to the field's height and give the rest to the Assignments sheet. Rejected: the marks stay as small as they are, and the sheet already has its own heights (W-000018).

## Consequences

- The map shows in the deep field's upper right while the view moves. The grass under the field that it used to wait in is now field.
- Controls over the bands sit over field, not over the Play. `tests/e2e/reachable.ts` measures the frame and what is drawn on it, not the paper.
- `tests/e2e/phone-field-fills-stage.spec.ts` checks the fill at 360, 390 and 430 wide and the letterbox held sideways.
