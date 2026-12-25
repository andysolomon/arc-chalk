import {
  emptyPlayDocument,
  hashPlayDocument,
  highSchoolFieldProfile,
  type PlayDocument,
} from "@chalk/domain";
import {
  createEditorStore,
  type EditorPersistence,
  type EditorPersistenceCommit,
} from "@chalk/editor";
import { describe, expect, it } from "vitest";

/**
 * Ways a name from the model could land wrong in the editor, written down
 * before the code was (ADR 0105). The name arrives seconds after the edit it
 * is about, so each of these is an order of events a spec cannot hold still.
 *
 *  1. Undo takes the name off alone, and the Coach presses it twice to get
 *     back the edit he meant.
 *  2. The name lands after an Undo and throws his Redo away.
 *  3. The name replaces one he is in the middle of typing.
 *  4. The name lands on the Play he opened next.
 *  5. His next keystroke in the same field joins the step the name joined,
 *     and Redo no longer reproduces the Play.
 *  6. The name is written over a Play whose last save failed.
 *  7. A turn that names nothing leaves "Saving on this device…" showing.
 */

const blank = (id: string): PlayDocument =>
  emptyPlayDocument({
    id,
    playbookId: "playbook_names",
    fieldProfile: highSchoolFieldProfile,
  });

async function storeOn(play: PlayDocument) {
  const commits: EditorPersistenceCommit[] = [];
  const refuse = { next: false };
  const persistence: EditorPersistence = {
    async commitPlay(input) {
      if (refuse.next) {
        refuse.next = false;
        throw new Error("The device refused the write.");
      }
      commits.push(input);
      return {
        playId: input.play.id,
        documentHash: await hashPlayDocument(input.play),
        committedAtMs: commits.length,
      };
    },
  };
  const store = createEditorStore({
    initialDocument: play,
    initialDocumentHash: await hashPlayDocument(play),
    persistence,
  });
  return { store, commits, refuse };
}

const notes = (text: string) => ({ kind: "set-notes", notes: text }) as const;

describe("a name Chalk gives the open Play", () => {
  it("goes with the edit it is about, in one Undo and one Redo", async () => {
    const { store, commits } = await storeOn(blank("play_a"));
    await store.applyCommand(notes("Slants"));
    await store.nameByChalk(() => "Slant Flat");
    expect(store.getSnapshot()).toMatchObject({
      document: { name: "Slant Flat", autoName: "Slant Flat" },
      undo: { undoDepth: 1, undoLabel: "Edit Play notes" },
    });
    expect(commits.at(-1)?.play.name).toBe("Slant Flat");

    await store.undo();
    const undone = store.getSnapshot().document;
    expect([undone.name, undone.notes]).toEqual(["Untitled play", ""]);
    expect(undone).not.toHaveProperty("autoName");
    expect((await store.redo()).status).toBe("applied");
    const redone = store.getSnapshot().document;
    expect([redone.name, redone.notes]).toEqual(["Slant Flat", "Slants"]);
  });

  it("leaves a Redo the Coach can still take", async () => {
    const { store } = await storeOn(blank("play_a"));
    await store.applyCommand(notes("Slants"));
    await store.applyCommand({ kind: "set-tags", tags: ["quick"] });
    await store.undo();
    await store.nameByChalk(() => "Slant Flat");
    expect(store.getSnapshot()).toMatchObject({
      document: { name: "Untitled play" },
      undo: { canRedo: true },
    });
  });

  it("leaves a name he is typing alone", async () => {
    const { store } = await storeOn(blank("play_a"));
    await store.applyCommand(notes("Slants"));
    store.setPlayNameDraft("Thun");
    await store.nameByChalk(() => "Slant Flat");
    expect(store.getSnapshot()).toMatchObject({
      draftPlayName: "Thun",
      document: { name: "Untitled play" },
    });
  });

  it("asks about the Play on screen when its turn comes", async () => {
    const { store } = await storeOn(blank("play_a"));
    await store.applyCommand(notes("Slants"));
    const next = blank("play_b");
    const opened = store.openStoredPlay({
      document: next,
      documentHash: await hashPlayDocument(next),
    });
    const seen: string[] = [];
    await store.nameByChalk((document) => {
      seen.push(document.id);
      return document.id === "play_a" ? "Slant Flat" : undefined;
    });
    await opened;
    // A Play just opened has no edit of his for a name to join.
    expect(seen).toEqual([]);
    expect(store.getSnapshot().document).toEqual(next);
  });

  it("keeps a run of typing undoable on both sides of it", async () => {
    const { store } = await storeOn(blank("play_a"));
    await store.applyCommand(notes("S"), { coalesce: true });
    await store.nameByChalk(() => "Slant Flat");
    await store.applyCommand(notes("Sl"), { coalesce: true });
    for (const step of ["undo", "undo", "redo", "redo"] as const) {
      expect((await store[step]()).status).toBe("applied");
    }
    expect(store.getSnapshot().document).toMatchObject({
      name: "Slant Flat",
      notes: "Sl",
    });
  });

  it("waits while the Play's last save has failed", async () => {
    const { store, commits, refuse } = await storeOn(blank("play_a"));
    refuse.next = true;
    await store.applyCommand(notes("Slants"));
    await store.nameByChalk(() => "Slant Flat");
    expect(commits).toEqual([]);
    expect(store.getSnapshot()).toMatchObject({
      document: { name: "Untitled play" },
      localSave: { phase: "error" },
    });
  });

  it("shows the last save again when it names nothing", async () => {
    const { store, commits } = await storeOn(blank("play_a"));
    await store.applyCommand(notes("Slants"));
    await store.nameByChalk(() => undefined);
    expect(commits).toHaveLength(1);
    expect(store.getSnapshot().localSave.phase).toBe("saved");
  });
});
