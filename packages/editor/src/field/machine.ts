import {
  NEW_LABEL_DEFAULTS,
  type PlayCommand,
  type PlayDocument,
} from "@chalk/domain";

import {
  buildDeleteCommand,
  buildMoveCommand,
  holdMove,
  expandSelectionToGroups,
  movePreview,
  removeRouteBreakCommand,
  removeRouteChoiceCommand,
} from "./commands";
import {
  buildMirrorCommand,
  buildPasteCommand,
  copySelection,
} from "./clipboard";
import {
  addDrawPoint,
  bendLastSegment,
  clearDrawing,
  drawTarget,
  dropLastStroke,
  finishDrawing,
  grabsLineEnd,
  hasTracedStroke,
  holdDrawPoint,
  holdStroke,
  liftStroke,
  routeDragAim,
  startDrawing,
  traceDrawPoint,
} from "./drawing";
import {
  clampToField,
  coordinate,
  fieldHitOptions,
  hitTestField,
  isSelected,
  marqueeHits,
  nearestSegmentIndex,
  sameItem,
  screenDistancePx,
} from "./geometry";
import { editHandle, handleLabels } from "./handles";
import {
  DRAW_CURVE_THRESHOLD_PX,
  MARQUEE_THRESHOLD_PX,
  moveThresholdPx,
  type FieldGesture,
  type FieldInteractionContext,
  type FieldInteractionEvent,
  type FieldInteractionModel,
  type FieldInteractionResult,
  type FieldItemRef,
  type FieldPick,
  type FieldPointerInput,
  pickedItems,
  routePart,
} from "./model";

/**
 * One state machine turns pointer and keyboard input from any modality into
 * the same selection changes and PlayCommands (ADR 0016). Nothing here
 * touches the EditorStore: a gesture previews out of this model and commits
 * exactly one command when it completes.
 */

function withGesture(
  model: FieldInteractionModel,
  gesture: FieldGesture,
): FieldInteractionModel {
  return { ...model, gesture };
}

/**
 * Settles what the Coach has picked. Given the Play, a thing tied into a
 * group brings the rest of its group with it, which is the only thing a group
 * does — so it is done here, at the one place a selection is settled, rather
 * than at each of the ways he can arrive at one.
 */
function withSelection(
  model: FieldInteractionModel,
  selection: readonly FieldItemRef[],
  document?: PlayDocument,
): FieldInteractionModel {
  return {
    ...model,
    pick: {
      kind: "items",
      items: document
        ? expandSelectionToGroups(document, selection)
        : selection,
    },
    gesture: { kind: "idle" },
  };
}

function pointerDown(
  model: FieldInteractionModel,
  input: FieldPointerInput,
  context: FieldInteractionContext,
): FieldInteractionResult {
  // One gesture at a time; a second finger neither pans nor breaks the first.
  if (model.gesture.kind !== "idle") return { model };
  if (input.button !== undefined && input.button !== 0) return { model };

  // Mid-drawing, every press places the next break — even over a Player. A
  // free line's press takes hold of the pointer instead: the stroke runs
  // from the last break to wherever the pointer goes until it lifts. So
  // does a press on the end of a line clicked in breaks, which picks the
  // line up to draw on from it by hand.
  if (model.drawing) {
    if (
      model.drawing.mode === "free" ||
      grabsLineEnd(model.drawing, input, context)
    ) {
      return {
        model: holdStroke(model, model.drawing, input.point, context),
      };
    }
    return { model: addDrawPoint(model, model.drawing, input, context) };
  }

  const found = hitTestField(
    context.scene,
    input.point,
    context.screenScale,
    fieldHitOptions(input.pointerType),
  );
  const hit = found?.item;

  if (hit) {
    const selection = pickedItems(model.pick);
    if (input.shiftKey) {
      // Shift settles membership on the press itself; no drag follows.
      return {
        model: withSelection(
          model,
          isSelected(selection, hit)
            ? selection.filter((item) => !sameItem(item, hit))
            : [...selection, hit],
          context.document,
        ),
      };
    }
    const already = isSelected(selection, hit);
    const wasMulti = already && selection.length > 1;
    // A thing tied into a group is picked with the rest of it, and dragged
    // with the rest of it, which is the whole of what a group is for.
    const picked = already
      ? selection
      : expandSelectionToGroups(context.document, [hit]);
    const items = wasMulti || picked.length > 1 ? picked : [hit];
    // Pressing a choice picks that choice straight away, since it is its own
    // line rather than a piece of the route's stem. Only on its own, though:
    // in a group the press takes the group.
    const pick: FieldPick = already
      ? model.pick
      : picked.length === 1 &&
          hit.kind === "path" &&
          found?.branchIndex !== undefined
        ? { kind: "choice", pathId: hit.id, branch: found.branchIndex }
        : { kind: "items", items: picked };
    return {
      model: {
        ...model,
        pick,
        gesture: {
          kind: "pressing",
          pointerId: input.pointerId,
          items,
          clickItem: hit,
          wasMulti,
          wasSingle: already && selection.length === 1,
          start: input.point,
          ...(found?.branchIndex === undefined
            ? {}
            : { hitBranchIndex: found.branchIndex }),
        },
      },
    };
  }

  if (context.tool === "text") {
    const createId = context.createId ?? ((prefix: string) => `${prefix}_new`);
    const id = createId("label");
    // A new note belongs to whichever unit the Coach was working on: the
    // side of the selected Player, not where on the field he pressed —
    // depth notes and progression numbers live downfield too.
    const selectedPlayer = context.document.players.find((player) =>
      pickedItems(model.pick).some(
        (item) => item.kind === "player" && item.id === player.id,
      ),
    );
    return {
      model: withSelection(model, [{ kind: "label", id }]),
      command: {
        kind: "batch",
        label: "Add label",
        commands: [
          {
            kind: "insert-labels",
            labels: [
              {
                index: context.document.labels.length,
                item: {
                  id,
                  // A note pressed in the grass outside the paint lands on
                  // its edge, like anything else put down there.
                  position: clampToField(input.point, context),
                  ...NEW_LABEL_DEFAULTS,
                  ...(selectedPlayer?.unit === "defense"
                    ? { unit: "defense" as const }
                    : {}),
                },
              },
            ],
          },
        ],
      },
      requestedTool: "select",
      editingLabelId: id,
    };
  }

  return {
    model: withGesture(model, {
      kind: "marquee",
      pointerId: input.pointerId,
      anchor: input.point,
      corner: input.point,
      additive: input.shiftKey === true,
      active: false,
    }),
  };
}

function pointerMove(
  model: FieldInteractionModel,
  input: FieldPointerInput,
  context: FieldInteractionContext,
): FieldInteractionResult {
  const drawing = model.drawing;
  if (drawing && model.gesture.kind === "idle") {
    if (
      drawing.initialDrag &&
      drawing.initialDrag.pointerId !== input.pointerId
    )
      return { model };
    // The press lands on the dot, upfield of the man. Follow the drag from
    // his stance instead, or the first segment is straight ahead before the
    // finger has chosen a direction. Either way the drag is the hand drawing
    // his route, so it is traced as it goes — a straight pull still lands
    // one clean break when it lifts.
    if (drawing.initialDrag) {
      const stance = drawing.points[0] ?? drawing.cursor;
      const aim = routeDragAim(stance, drawing.initialDrag.point, input.point);
      return { model: traceDrawPoint(model, drawing, aim, context) };
    }
    // A stroke follows the held pointer; lifted, the pointer only aims.
    if (drawing.strokeFrom !== undefined) {
      return { model: traceDrawPoint(model, drawing, input.point, context) };
    }
    const last = drawing.points.at(-1)!;
    if (
      drawing.mode === "breaks" &&
      drawing.pointerDown &&
      drawing.points.length > 1 &&
      screenDistancePx(
        drawing.pressedAt ?? last,
        input.point,
        context.screenScale,
      ) > DRAW_CURVE_THRESHOLD_PX
    ) {
      return {
        model: {
          ...model,
          drawing: bendLastSegment(drawing, input.point, context),
        },
      };
    }
    return {
      model: {
        ...model,
        drawing: {
          ...drawing,
          cursor: drawTarget(drawing, input.point, input.shiftKey, context),
        },
      },
    };
  }

  const gesture = model.gesture;
  if (gesture.kind === "idle") return { model };
  if (gesture.pointerId !== input.pointerId) return { model };

  if (gesture.kind === "pressing") {
    if (
      screenDistancePx(gesture.start, input.point, context.screenScale) <
      moveThresholdPx(input.pointerType)
    ) {
      return { model };
    }
    const preview = movePreview(
      context,
      gesture.items,
      gesture.start,
      input.point,
      input.free === true,
    );
    return {
      model: withGesture(model, {
        kind: "moving",
        pointerId: gesture.pointerId,
        items: gesture.items,
        start: gesture.start,
        ...preview,
      }),
    };
  }

  if (gesture.kind === "moving") {
    const preview = movePreview(
      context,
      gesture.items,
      gesture.start,
      input.point,
      input.free === true,
    );
    return {
      model: withGesture(model, { ...gesture, ...preview }),
    };
  }

  if (gesture.kind === "handle") {
    // Until it moves, the gesture's point is where the handle was pressed. A
    // press that only wobbles picks the break and leaves it where it stands.
    if (
      !gesture.moved &&
      screenDistancePx(gesture.point, input.point, context.screenScale) <
        moveThresholdPx(input.pointerType)
    ) {
      return { model };
    }
    const edit = editHandle(
      context,
      gesture.handle,
      input.point,
      input.shiftKey,
    );
    if (!edit) return { model };
    const { update, ...shown } = edit;
    return {
      model: withGesture(model, {
        ...gesture,
        ...shown,
        preview: update,
        point: input.point,
        shiftKey: input.shiftKey,
        moved: true,
      }),
    };
  }

  // A finger on the grass draws a box under Select too (ADR 0079), and is
  // owed the same wobble before its tap becomes one as a press on a man is.
  const active =
    gesture.active ||
    screenDistancePx(gesture.anchor, input.point, context.screenScale) >
      Math.max(MARQUEE_THRESHOLD_PX, moveThresholdPx(input.pointerType));
  return {
    model: withGesture(model, { ...gesture, corner: input.point, active }),
  };
}

function pointerUp(
  model: FieldInteractionModel,
  input: FieldPointerInput,
  context: FieldInteractionContext,
): FieldInteractionResult {
  const initialDrag = model.drawing?.initialDrag;
  if (model.drawing?.mode === "free") {
    if (initialDrag && initialDrag.pointerId !== input.pointerId) {
      return { model };
    }
    // A stroke ends where the pointer lifts, and that is the line — the way
    // a pen leaves the whiteboard. A press that never moved, on the dot or
    // the grass, leaves the line in hand for the stroke still to come.
    const released = {
      ...model,
      drawing: {
        ...model.drawing,
        initialDrag: undefined,
        pointerDown: false,
        strokeFrom: undefined,
      },
    };
    return hasTracedStroke(model.drawing)
      ? finishDrawing(released, context)
      : { model: released };
  }
  // Clicking breaks, a stroke off the dot or off the end of the line keeps
  // the shape the hand drew, and the line stays in hand for the next break.
  if (model.drawing && initialDrag) {
    if (initialDrag.pointerId !== input.pointerId) return { model };
    const stance = model.drawing.points[0] ?? input.point;
    const aimed = {
      ...input,
      point: routeDragAim(stance, initialDrag.point, input.point),
    };
    return { model: liftStroke(model, model.drawing, aimed, context) };
  }
  if (model.drawing?.strokeFrom !== undefined) {
    return { model: liftStroke(model, model.drawing, input, context) };
  }
  if (model.drawing?.pointerDown) {
    // Releasing keeps the drawing alive; the next press places the next break.
    return {
      model: { ...model, drawing: { ...model.drawing, pointerDown: false } },
    };
  }

  const gesture = model.gesture;
  if (gesture.kind === "idle") return { model };
  if (gesture.pointerId !== input.pointerId) return { model };

  if (gesture.kind === "pressing") {
    // A press that never moved is a click. On a multi-selection it narrows to
    // the item under the pointer, exactly as the original did.
    if (gesture.wasMulti) {
      return {
        model: withSelection(model, [gesture.clickItem], context.document),
      };
    }
    // A click on a route already selected on its own narrows to the line the
    // Coach pointed at: a branch if he pointed at one, otherwise the segment
    // of the main line nearest his press. This is how the original let a
    // Coach reach one piece of a route without a second control.
    if (gesture.clickItem.kind === "path" && gesture.wasSingle) {
      const pathId = gesture.clickItem.id;
      const path = context.document.paths.find(({ id }) => id === pathId);
      if (gesture.hitBranchIndex !== undefined) {
        return {
          model: {
            ...withGesture(model, { kind: "idle" }),
            pick: { kind: "choice", pathId, branch: gesture.hitBranchIndex },
          },
        };
      }
      // Narrowed onto a choice, a click on the main line picks that line
      // whole, the same as a first click on the route. Without this the
      // choice held on, and the stem it forked from could not be picked
      // again. An alternate with a choice off its end is one such stem.
      if (routePart(model.pick).branch !== undefined) {
        return { model: withSelection(model, [gesture.clickItem]) };
      }
      if (path && path.points.length > 2) {
        return {
          model: {
            ...withGesture(model, { kind: "idle" }),
            pick: {
              kind: "segment",
              pathId,
              segment: nearestSegmentIndex(
                path,
                gesture.start,
                context.screenScale,
              ),
            },
          },
        };
      }
    }
    return { model: withGesture(model, { kind: "idle" }) };
  }

  if (gesture.kind === "moving") {
    const command = buildMoveCommand(
      context.document,
      gesture.items,
      gesture.translation,
    );
    return {
      model: withGesture(model, { kind: "idle" }),
      ...(command === undefined ? {} : { command }),
    };
  }

  if (gesture.kind === "handle") {
    // A handle pressed but never dragged only selected its break. A drag is
    // built again from the Play this release is given, which in the save
    // queue is the Play as it stands when the edit's turn runs.
    const edit = gesture.moved
      ? editHandle(context, gesture.handle, gesture.point, gesture.shiftKey)
      : undefined;
    return {
      model: withGesture(model, { kind: "idle" }),
      ...(edit
        ? {
            command: {
              kind: "batch",
              label: handleLabels[gesture.handle.kind],
              commands: [edit.update],
            } satisfies PlayCommand,
          }
        : {}),
    };
  }

  if (!gesture.active) {
    // A click on empty grass clears the selection; with Shift held it keeps it.
    return {
      model: gesture.additive
        ? withGesture(model, { kind: "idle" })
        : withSelection(model, []),
    };
  }
  const hits = marqueeHits(context.scene, gesture.anchor, gesture.corner);
  const picked = pickedItems(model.pick);
  const selection = gesture.additive
    ? [...picked, ...hits.filter((hit) => !isSelected(picked, hit))]
    : hits;
  return { model: withSelection(model, selection, context.document) };
}

export function fieldInteraction(
  model: FieldInteractionModel,
  event: FieldInteractionEvent,
  context: FieldInteractionContext,
): FieldInteractionResult {
  switch (event.type) {
    case "pointer-down":
      return pointerDown(model, event.input, context);
    case "pointer-move":
      return pointerMove(model, event.input, context);
    case "pointer-up":
      return pointerUp(model, event.input, context);
    case "pointer-cancel":
      // The platform took the pointer (palm, system gesture). Nothing was
      // committed mid-gesture, so dropping the gesture is a clean revert; a
      // drawing survives — only its held pointer is released.
      return {
        model: {
          ...withGesture(model, { kind: "idle" }),
          ...(model.drawing === undefined
            ? {}
            : {
                drawing: {
                  ...model.drawing,
                  initialDrag: undefined,
                  pointerDown: false,
                  strokeFrom: undefined,
                },
              }),
        },
      };
    case "escape": {
      // Escape steps outward: the drawing, then the gesture, then the
      // selection — the original's ladder.
      if (model.drawing) {
        return { model: clearDrawing(model) };
      }
      if (model.gesture.kind !== "idle") {
        return { model: withGesture(model, { kind: "idle" }) };
      }
      return pickedItems(model.pick).length > 0
        ? { model: withSelection(model, []) }
        : { model };
    }
    case "delete": {
      const drawing = model.drawing;
      if (drawing) {
        // Backspace edits the drawing before it deletes anything: the typed
        // depth first, then the last break, then the drawing itself.
        if (drawing.depthBuffer !== "") {
          return {
            model: {
              ...model,
              drawing: {
                ...drawing,
                depthBuffer: drawing.depthBuffer.slice(0, -1),
              },
            },
          };
        }
        if (drawing.points.at(-1)?.traced) {
          return { model: { ...model, drawing: dropLastStroke(drawing) } };
        }
        if (drawing.points.length > 1) {
          return {
            model: {
              ...model,
              drawing: { ...drawing, points: drawing.points.slice(0, -1) },
            },
          };
        }
        return { model: clearDrawing(model) };
      }
      return deletePick(
        model,
        event.whole
          ? { kind: "items", items: pickedItems(model.pick) }
          : model.pick,
        context,
      );
    }
    case "select-all":
      // Everything on the field — what is drawn, the way a marquee sees it,
      // so a hidden shadow or a hidden layer is not swept up unseen.
      return {
        model: withSelection(model, [
          ...context.scene.players.map(
            ({ id }) => ({ kind: "player", id }) as const,
          ),
          ...context.scene.paths
            .filter(({ trail }) => trail !== true)
            .map(({ id }) => ({ kind: "path", id }) as const),
          ...context.scene.labels.map(
            ({ id }) => ({ kind: "label", id }) as const,
          ),
        ]),
      };
    case "nudge": {
      // The original had no keyboard nudge; ADR 0016 requires a keyboard
      // alternative to dragging, so each press is its own small, undoable move.
      const selection = pickedItems(model.pick);
      if (selection.length === 0) return { model };
      const command = buildMoveCommand(
        context.document,
        selection,
        holdMove(
          context,
          selection,
          coordinate(event.lateralYards, event.depthYards),
        ),
      );
      return { model, ...(command === undefined ? {} : { command }) };
    }
    case "start-route": {
      if (model.drawing || model.gesture.kind !== "idle") return { model };
      if (event.input?.button !== undefined && event.input.button !== 0)
        return { model };
      const started = startDrawing(
        "route",
        event.playerId,
        context,
        event.mode,
      );
      if (!started?.drawing || !event.input) return { model: started ?? model };
      return {
        model: {
          ...started,
          drawing: { ...started.drawing, initialDrag: event.input },
        },
      };
    }
    case "start-drawing": {
      // A line begins at his stance and waits for the first break; nothing
      // else may be in hand, and the man must still be on the field.
      if (model.drawing || model.gesture.kind !== "idle") return { model };
      return {
        model:
          startDrawing(event.kind, event.playerId, context, event.mode) ??
          model,
      };
    }
    case "finish-drawing":
      return finishDrawing(model, context);
    case "set-drawing-mode": {
      // Switching mid-line keeps what is drawn: the breaks placed so far
      // stay, and the next press traces or clicks as the new mode says.
      const drawing = model.drawing;
      if (!drawing || drawing.mode === event.mode) return { model };
      return {
        model: {
          ...model,
          drawing: {
            ...drawing,
            mode: event.mode,
            depthBuffer: "",
            cursor: drawing.points.at(-1) ?? drawing.cursor,
          },
        },
      };
    }
    case "handle-down": {
      if (model.drawing || model.gesture.kind !== "idle") return { model };
      const handle = event.handle;
      // A leader is seeded from where it already points, so a press that
      // never moves leaves it exactly where it was.
      const seedPoint =
        handle.kind === "leader"
          ? (context.document.labels.find(({ id }) => id === handle.labelId)
              ?.leader?.endpoint ?? event.input.point)
          : event.input.point;
      const seed = editHandle(context, handle, seedPoint, event.input.shiftKey);
      if (!seed) return { model };
      const owner: FieldItemRef =
        handle.kind === "leader"
          ? { kind: "label", id: handle.labelId }
          : { kind: "path", id: handle.pathId };
      const kept = pickedItems(model.pick);
      return {
        model: {
          ...model,
          pick:
            handle.kind === "node"
              ? {
                  kind: "break",
                  pathId: handle.pathId,
                  branch: handle.branchIndex,
                  node: handle.pointIndex,
                }
              : kept.length === 1 && sameItem(kept[0]!, owner)
                ? model.pick
                : { kind: "items", items: [owner] },
          gesture: {
            kind: "handle",
            pointerId: event.input.pointerId,
            handle,
            point: seedPoint,
            shiftKey: event.input.shiftKey,
            preview: seed.update,
            guides: [],
            moved: false,
          },
        },
      };
    }
    case "insert-node": {
      const path = context.document.paths.find(({ id }) => id === event.pathId);
      if (!path || path.points.length < 2) return { model };
      const index = nearestSegmentIndex(path, event.point, context.screenScale);
      const points = [...path.points];
      points.splice(index, 0, {
        lateralYards: coordinate(
          event.point.lateralYards,
          event.point.depthYards,
        ).lateralYards,
        depthYards: coordinate(event.point.lateralYards, event.point.depthYards)
          .depthYards,
      });
      return {
        model: {
          ...model,
          pick: { kind: "break", pathId: path.id, node: index },
          gesture: { kind: "idle" },
        },
        command: {
          kind: "batch",
          label: "Add route break",
          commands: [{ kind: "update-path", path: { ...path, points } }],
        },
      };
    }
    case "point-at": {
      // What he already picked stays picked, so asking about one of several
      // does not throw the rest away; anything else becomes the selection on
      // its own. Whatever was in flight is abandoned — he has stopped to look.
      return {
        model: {
          ...withGesture(model, { kind: "idle" }),
          pick: isSelected(pickedItems(model.pick), event.item)
            ? model.pick
            : { kind: "items", items: [event.item] },
          drawing: undefined,
        },
      };
    }
    case "copy": {
      const clipboard = copySelection(
        context.document,
        pickedItems(model.pick),
      );
      return { model: clipboard ? { ...model, clipboard } : model };
    }
    case "paste":
    case "duplicate": {
      // Duplicate is a copy and a paste in one press, so it neither reads
      // nor disturbs whatever the Coach has on the clipboard.
      const source =
        event.type === "duplicate"
          ? copySelection(context.document, pickedItems(model.pick))
          : model.clipboard;
      if (!source) return { model };
      const createId =
        context.createId ?? ((prefix: string) => `${prefix}_new`);
      const pasted = buildPasteCommand(
        context.document,
        source,
        createId,
        context.depthWindow,
      );
      if (!pasted) return { model };
      return {
        model: {
          ...model,
          pick: { kind: "items", items: pasted.selection },
          gesture: { kind: "idle" },
        },
        command: pasted.command,
      };
    }
    case "mirror": {
      const command = buildMirrorCommand(
        context.document,
        pickedItems(model.pick),
      );
      return { model, ...(command === undefined ? {} : { command }) };
    }
    case "depth-digit": {
      const drawing = model.drawing;
      if (!drawing || !/^[0-9.]$/.test(event.digit)) return { model };
      // A traced line has no next break to give a depth to.
      if (drawing.mode === "free") return { model };
      const depthBuffer = drawing.depthBuffer + event.digit;
      const typed = Number.parseFloat(depthBuffer);
      return {
        model: {
          ...model,
          drawing: {
            ...drawing,
            depthBuffer,
            cursor: Number.isNaN(typed)
              ? drawing.cursor
              : holdDrawPoint(
                  drawing,
                  coordinate(drawing.cursor.lateralYards, typed),
                  context,
                ),
          },
        },
      };
    }
  }
}
/**
 * What Backspace takes is what is picked: the things, or the one piece of a
 * route. A segment is not a thing of its own, so it takes its route.
 */
function deletePick(
  model: FieldInteractionModel,
  pick: FieldPick,
  context: FieldInteractionContext,
): FieldInteractionResult {
  switch (pick.kind) {
    case "items":
      return deleteItems(model, pick.items, context);
    case "segment":
      return deleteItems(model, [{ kind: "path", id: pick.pathId }], context);
    case "choice": {
      const command = removeRouteChoiceCommand(
        context.document,
        pick.pathId,
        pick.branch,
      );
      if (!command) return { model };
      return {
        model: {
          ...model,
          pick: { kind: "items", items: [{ kind: "path", id: pick.pathId }] },
        },
        command,
      };
    }
    case "break": {
      const command = removeRouteBreakCommand(
        context.document,
        pick.pathId,
        pick.node,
        pick.branch,
      );
      if (!command) return { model };
      return {
        model: { ...model, pick: pickAfterBreak(pick, context.document) },
        command,
      };
    }
  }
}

function deleteItems(
  model: FieldInteractionModel,
  items: readonly FieldItemRef[],
  context: FieldInteractionContext,
): FieldInteractionResult {
  if (items.length === 0) return { model };
  const command = buildDeleteCommand(context.document, items);
  return {
    model: withSelection(model, []),
    ...(command === undefined ? {} : { command }),
  };
}

/**
 * Once Backspace takes a break, the break before it is picked, so pressing
 * again keeps walking the line back the way it does while drawing. Taking a
 * choice's first break leaves the choice picked. Taking the one break a
 * choice has left takes the choice too, and leaves the route picked whole.
 */
function pickAfterBreak(
  pick: Extract<FieldPick, { kind: "break" }>,
  document: PlayDocument,
): FieldPick {
  const route: FieldPick = {
    kind: "items",
    items: [{ kind: "path", id: pick.pathId }],
  };
  if (pick.branch === undefined) {
    return pick.node > 0 ? { ...pick, node: pick.node - 1 } : route;
  }
  const path = document.paths.find(({ id }) => id === pick.pathId);
  if (path?.branches[pick.branch]?.points.length === 1) return route;
  return pick.node > 0
    ? { ...pick, node: pick.node - 1 }
    : { kind: "choice", pathId: pick.pathId, branch: pick.branch };
}

/**
 * The transient preview is the commit builder run early: what the Coach sees
 * mid-drag is exactly the document the release would produce.
 */
export function gesturePreviewCommand(
  model: FieldInteractionModel,
  document: PlayDocument,
): PlayCommand | undefined {
  if (model.gesture.kind === "moving") {
    return buildMoveCommand(
      document,
      model.gesture.items,
      model.gesture.translation,
    );
  }
  if (model.gesture.kind === "handle" && model.gesture.moved) {
    return {
      kind: "batch",
      label: handleLabels[model.gesture.handle.kind],
      commands: [model.gesture.preview],
    };
  }
  return undefined;
}

/**
 * After an undo, redo, or restore the document may no longer contain what was
 * selected. Selection quietly narrows to what still exists, and any in-flight
 * gesture that references a vanished item is abandoned.
 *
 * `pendingIds` are entities a command has created but whose commit has not
 * landed yet. Without them a Player, route, or note would be deselected in
 * the instant between the Coach making it and the save arriving — absent
 * because it is still on its way, not because an undo took it.
 */
function prunePick(
  pick: FieldPick,
  exists: (item: FieldItemRef) => boolean,
): FieldPick {
  switch (pick.kind) {
    case "items": {
      const items = pick.items.filter(exists);
      return items.length === pick.items.length
        ? pick
        : { kind: "items", items };
    }
    // A piece outlives an edit to its own route, so the Coach can make two
    // changes to one segment in a row.
    case "segment":
    case "choice":
    case "break":
      return exists({ kind: "path", id: pick.pathId })
        ? pick
        : { kind: "items", items: [] };
  }
}

export function pruneFieldSelection(
  model: FieldInteractionModel,
  document: PlayDocument,
  pendingIds: ReadonlySet<string> = new Set(),
): FieldInteractionModel {
  const exists = (item: FieldItemRef): boolean => {
    if (pendingIds.has(item.id)) return true;
    switch (item.kind) {
      case "player":
        return document.players.some(({ id }) => id === item.id);
      case "path":
        return document.paths.some(({ id }) => id === item.id);
      case "label":
        return document.labels.some(({ id }) => id === item.id);
    }
  };
  const pick = prunePick(model.pick, exists);
  const gestureItems =
    model.gesture.kind === "pressing" || model.gesture.kind === "moving"
      ? model.gesture.items
      : [];
  const gesture: FieldGesture = gestureItems.every(exists)
    ? model.gesture
    : { kind: "idle" };
  // A route being drawn from a Player an undo removed has nothing to attach
  // to, so it is abandoned rather than left pointing at a ghost.
  const drawing =
    model.drawing && exists({ kind: "player", id: model.drawing.playerId })
      ? model.drawing
      : undefined;
  if (
    pick === model.pick &&
    gesture === model.gesture &&
    drawing === model.drawing
  ) {
    return model;
  }
  return {
    ...model,
    pick,
    gesture,
    ...(drawing === undefined ? { drawing: undefined } : { drawing }),
  };
}
