import {
  hasNamedIdea,
  playNameBrief,
  playNameWithIdea,
  type PlayDocument,
  type PlayNameBrief,
} from "@chalk/domain";
import type { SyncOrchestrator } from "@chalk/sync";

import type { ChalkRuntime } from "./editor-runtime";

/** How long the Coach's hand is off the Play before its routes are named. */
const PAUSE_MS = 2_500;

/**
 * Asks a model to name the routes the Coach drew by hand on the open Play,
 * once he pauses (ADR 0105). It asks again only when a man's job changes.
 * Opening a Play names nothing, and a name the Coach gave is never asked
 * about. When no answer comes, the Play keeps the name Chalk read off it.
 *
 * A name is a save of its own, and two saves of a Play that sync together
 * conflict (FindingOwnEditsConflict in the verify-sync skill). So it waits
 * until the edit it is about has synced.
 */
export function startPlayNamer(
  runtime: Pick<ChalkRuntime, "editorStore" | "namingBook">,
  sync: Pick<SyncOrchestrator, "getSnapshot">,
  nameIdea: (brief: PlayNameBrief) => Promise<string | null>,
): () => void {
  const { editorStore, namingBook } = runtime;
  const briefOf = (play: PlayDocument) =>
    playNameBrief(play, namingBook(play.id));
  /** What the brief is about. The set alone changing asks nothing new. */
  const jobsOn = (play: PlayDocument) => briefOf(play)?.jobs.join("\n");
  const jobsNamed = (play: PlayDocument) =>
    hasNamedIdea(play, namingBook(play.id)) ? jobsOn(play) : undefined;

  let open = editorStore.getSnapshot().document;
  let named = jobsNamed(open);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asking = false;

  const wait = () => {
    clearTimeout(timer);
    timer = setTimeout(() => void name(), PAUSE_MS);
  };

  const name = async (): Promise<void> => {
    const { document, localSave, undo } = editorStore.getSnapshot();
    const brief = briefOf(document);
    const jobs = brief?.jobs.join("\n");
    if (!brief || jobs === named || undo.canRedo) return;
    const { status } = sync.getSnapshot();
    if (asking || localSave.phase === "saving" || status === "syncing") {
      wait();
      return;
    }
    if (localSave.phase !== "saved" || status !== "synced") return;

    asking = true;
    const idea = await nameIdea(brief).catch(() => undefined);
    asking = false;
    // No answer is asked for again after his next edit.
    if (idea === undefined || editorStore.getSnapshot().document !== document) {
      return;
    }
    named = jobs;
    if (idea === null) return;
    await editorStore.nameByChalk((play) =>
      play === document
        ? playNameWithIdea(play, idea, namingBook(play.id))
        : undefined,
    );
  };

  const stop = editorStore.subscribe(() => {
    const { document } = editorStore.getSnapshot();
    if (document === open) return;
    const opened = document.id !== open.id;
    open = document;
    clearTimeout(timer);
    if (opened) named = jobsNamed(document);
    else wait();
  });

  return () => {
    stop();
    clearTimeout(timer);
  };
}
