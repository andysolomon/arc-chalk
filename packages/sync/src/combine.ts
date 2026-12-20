import {
  createStableId,
  type AssignmentAction,
  type PlayDocument,
} from "@chalk/domain";

export interface CombinePicks {
  readonly playerIds: readonly string[];
  readonly pathIds: readonly string[];
  readonly labelIds: readonly string[];
  readonly assignmentIds: readonly string[];
}

/**
 * Starts from one branch and copies chosen entities from the other. Copied
 * Players keep their ids when the base does not already have them; routes,
 * notes, Assignments and Assignment actions that would collide get new ids so
 * both sides survive. A copied note or Assignment follows its route to the
 * copy when that route was copied too. A pick is left out when a man or route
 * it points at is on neither the base nor the picks.
 */
export function combinePlayDocuments(
  base: PlayDocument,
  donor: PlayDocument,
  picks: CombinePicks,
): PlayDocument {
  const playerIds = new Set(base.players.map((player) => player.id));
  const players = [...base.players];
  for (const player of donor.players) {
    if (!picks.playerIds.includes(player.id) || playerIds.has(player.id)) {
      continue;
    }
    players.push(structuredClone(player));
    playerIds.add(player.id);
  }

  const pathIds = new Set(base.paths.map((path) => path.id));
  const paths = [...base.paths];
  // The id each copied route has on the combined Play, by its donor id.
  const copiedPathIds = new Map<string, string>();
  for (const path of donor.paths) {
    if (!picks.pathIds.includes(path.id)) continue;
    if (!playerIds.has(path.playerId)) continue;
    const id = pathIds.has(path.id) ? createStableId("path") : path.id;
    paths.push({ ...structuredClone(path), id });
    pathIds.add(id);
    copiedPathIds.set(path.id, id);
  }
  // The route a copied note or action names: the copy when its route came
  // over, else the base's route with that id, else none.
  const routeFor = (pathId: string): string | undefined =>
    copiedPathIds.get(pathId) ?? (pathIds.has(pathId) ? pathId : undefined);

  const labelIds = new Set(base.labels.map((label) => label.id));
  const labels = [...base.labels];
  for (const label of donor.labels) {
    if (!picks.labelIds.includes(label.id)) continue;
    const copy = structuredClone(label);
    const pathId = copy.binding ? routeFor(copy.binding.pathId) : undefined;
    if (copy.binding && pathId === undefined) continue;
    const id = labelIds.has(copy.id) ? createStableId("label") : copy.id;
    labels.push({
      ...copy,
      id,
      ...(copy.binding && pathId !== undefined
        ? { binding: { ...copy.binding, pathId } }
        : {}),
    });
    labelIds.add(id);
  }

  const assignmentIds = new Set(
    base.assignments.map((assignment) => assignment.id),
  );
  const actionIds = new Set(
    base.assignments.flatMap(({ actions }) => actions.map(({ id }) => id)),
  );
  // The action as the combined Play names it, or undefined when a route or
  // man it points at is not on the combined Play.
  const retarget = (action: AssignmentAction): AssignmentAction | undefined => {
    if (action.kind === "movement") {
      const pathId = routeFor(action.pathId);
      return pathId === undefined ? undefined : { ...action, pathId };
    }
    if (!("target" in action) || action.target === undefined) return action;
    const { target } = action;
    if (target.kind === "path") {
      const pathId = routeFor(target.pathId);
      return pathId === undefined
        ? undefined
        : { ...action, target: { ...target, pathId } };
    }
    if (target.kind === "player" && !playerIds.has(target.playerId)) {
      return undefined;
    }
    return action;
  };
  const assignments = [...base.assignments];
  for (const assignment of donor.assignments) {
    if (!picks.assignmentIds.includes(assignment.id)) continue;
    if (!playerIds.has(assignment.playerId)) continue;
    const copy = structuredClone(assignment);
    const retargeted = copy.actions.map(retarget);
    if (
      !retargeted.every(
        (action): action is AssignmentAction => action !== undefined,
      )
    ) {
      continue;
    }
    const actions = retargeted.map((action) => {
      const id = actionIds.has(action.id)
        ? createStableId("action")
        : action.id;
      actionIds.add(id);
      return { ...action, id };
    });
    const id = assignmentIds.has(copy.id)
      ? createStableId("assignment")
      : copy.id;
    assignments.push({ ...copy, id, actions });
    assignmentIds.add(id);
  }

  return {
    ...base,
    players,
    paths,
    labels,
    assignments,
  };
}
