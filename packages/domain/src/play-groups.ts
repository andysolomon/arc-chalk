import type { PlayGroup, Playbook } from "./schema";

/**
 * Play groups (ADR 0098): Plays of one Playbook that the list of Plays shows
 * together under a name the Coach gave them. A Play is in one group at most,
 * and a group with no Play left is gone. Everything here is pure; the runtime
 * writes the Playbook it returns.
 */

/** The book with these groups, less any that hold no Play. */
function withGroups(
  playbook: Playbook,
  groups: readonly PlayGroup[],
): Playbook {
  const { playGroups: _was, ...rest } = playbook;
  void _was;
  const kept = groups.filter(({ playIds }) => playIds.length > 0);
  return kept.length > 0 ? { ...rest, playGroups: [...kept] } : rest;
}

/** The groups with one Play taken out of whichever holds it. */
const without = (
  groups: readonly PlayGroup[],
  playId: string,
): readonly PlayGroup[] =>
  groups.map((group) =>
    group.playIds.includes(playId)
      ? { ...group, playIds: group.playIds.filter((id) => id !== playId) }
      : group,
  );

/** The group a Play is in, if it is in one. */
export function playGroupOf(
  playbook: Pick<Playbook, "playGroups">,
  playId: string,
): PlayGroup | undefined {
  return playbook.playGroups?.find(({ playIds }) => playIds.includes(playId));
}

/** Puts a Play in a group of its book, out of the one it was in. */
export function putPlayInGroup(
  playbook: Playbook,
  playId: string,
  groupId: string,
): Playbook {
  const groups = playbook.playGroups ?? [];
  if (!groups.some(({ id }) => id === groupId)) return playbook;
  return withGroups(
    playbook,
    without(groups, playId).map((group) =>
      group.id === groupId
        ? { ...group, playIds: [...group.playIds, playId] }
        : group,
    ),
  );
}

/** Starts a group with one Play in it, out of the one it was in. */
export function startPlayGroup(
  playbook: Playbook,
  group: { readonly id: string; readonly name: string },
  playId: string,
): Playbook {
  return withGroups(playbook, [
    ...without(playbook.playGroups ?? [], playId),
    { id: group.id, name: group.name, playIds: [playId] },
  ]);
}

/** Takes a Play out of its group. The Play stays in the book. */
export function takePlayFromGroup(
  playbook: Playbook,
  playId: string,
): Playbook {
  return withGroups(playbook, without(playbook.playGroups ?? [], playId));
}

export function renamePlayGroup(
  playbook: Playbook,
  groupId: string,
  name: string,
): Playbook {
  return withGroups(
    playbook,
    (playbook.playGroups ?? []).map((group) =>
      group.id === groupId ? { ...group, name } : group,
    ),
  );
}

/** Ends a group. Its Plays stay in the book, each on a row of its own. */
export function removePlayGroup(playbook: Playbook, groupId: string): Playbook {
  return withGroups(
    playbook,
    (playbook.playGroups ?? []).filter(({ id }) => id !== groupId),
  );
}

/** The groups without the Plays that have left the book or gone to the Trash. */
export function keepLivePlaysInGroups(
  playbook: Playbook,
  live: ReadonlySet<string>,
): Playbook {
  return withGroups(
    playbook,
    (playbook.playGroups ?? []).map((group) => ({
      ...group,
      playIds: group.playIds.filter((id) => live.has(id)),
    })),
  );
}
