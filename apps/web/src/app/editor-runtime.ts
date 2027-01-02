import { queueConceptsOnce, queuePlaybookRecordsOnce } from "@chalk/sync";
import {
  blankPlaybook,
  canonicalSha256,
  copyPlayInto,
  createStableId,
  duplicatePlaybook,
  decryptBackup,
  DEFAULT_PLAYBOOK_ID,
  emptyPlayDocument,
  encryptBackup,
  highSchoolFieldProfile,
  isNamedByChalk,
  keepLivePlaysInGroups,
  parseEncryptedBackup,
  playNameAfterEdit,
  playGroupOf,
  putPlayInGroup,
  removePlayGroup,
  renamePlayGroup,
  serializeEncryptedBackup,
  searchPlays,
  gamePlanRevisionSummary,
  starterPlaybookEnvelope,
  setPlayArchived,
  startPlayGroup,
  stickThunderPlay,
  takePlayFromGroup,
  type Concept,
  type Formation,
  type GamePlan,
  type GamePlanRevision,
  type GamePlanRevisionSummary,
  type NamingBook,
  type PlayDocument,
  type PlayPickScope,
  type PlaySearchQuery,
  type Playbook,
} from "@chalk/domain";
import {
  createEditorStore,
  type EditorPersistence,
  type EditorStore,
} from "@chalk/editor";
import {
  createDexieLocalRepository,
  SEARCH_PROJECTION_VERSION,
  type BackupImportResult,
  type ChalkLocalRepository,
  type PlayListPage,
  type PlaySearchProjection,
  type PlaybookSummary,
  type LocalImageBlob,
  type SessionRecovery,
  type StorageHealth,
  type StoredPlay,
  type ThumbnailDerivative,
  unlessBrowserRefuses,
} from "@chalk/local-db";

import {
  defaultBookConfigs,
  readBookConfigs,
  readCallSheetConfigs,
  readOutputPresets,
  readWristbandConfigs,
  type BookConfigs,
  type CallSheetConfig,
  type OutputPreset,
  type WristbandConfig,
} from "@chalk/exports";
import { standaloneCopy } from "../library/library-actions";
import { forgetOpened, openedDatabase } from "./device-accounts";
import { readPhonePlay } from "../shell/phone/phone-screen";
import { createShareCloud, type ShareCloudPort } from "../share/convex-share";
import {
  forgetSavedPlace,
  parseLocationPlace,
  readSavedPlace,
} from "./session-place";

const LIBRARY_OPEN_KEY = "libraryOpen.v1";
const LIBRARY_BROWSER_KEY = "library.browser.v1";
/** The book the Coach opened from the shelf, so a reload opens it again (ADR 0060). */
const OPEN_PLAYBOOK_KEY = "library.openPlaybook.v1";
/** How the shelf lists its books, remembered on this device (issue #166). */
export const SHELF_SORT_KEY = "library.shelfSort.v1";

/**
 * Which sets and calls the Coach starred. The original kept these beside the
 * work rather than inside it — a favorite is how this Coach reaches for a set
 * on this device, not a fact about the Play — so they live in preferences and
 * never travel in a Play's document.
 */
const FAVORITE_FORMATIONS_KEY = "formations.favorites.v1";
const FAVORITE_CALLS_KEY = "defenses.favorites.v1";

/** The sets a Coach saved himself, and what he starred in either book. */
interface CoachSets {
  readonly formations: readonly Formation[];
  readonly favoriteFormationIds: readonly string[];
  readonly favoriteCallIds: readonly string[];
}

export interface LibrarySnapshot {
  readonly playbook: Playbook;
  readonly concepts: readonly Concept[];
  readonly members: readonly PlaySearchProjection[];
}

/**
 * Every live Play a Game Plan can name: the open book as its snapshot has
 * it — that list is read again after each edit, so it is the fresher of the
 * two — and every other book on the shelf from the device-wide listing. A
 * plan's Calls may name Plays from any of the Coach's books (ADR 0067), so
 * names, hashes and the picker all read this rather than the open book alone.
 */
export function everyLibraryMember(
  snapshot: LibrarySnapshot,
  everyPlay: readonly PlaySearchProjection[] = [],
): readonly PlaySearchProjection[] {
  const others = everyPlay.filter(
    (member) => member.playbookId !== snapshot.playbook.id,
  );
  return others.length === 0
    ? snapshot.members
    : [...snapshot.members, ...others];
}

/**
 * How the Playbook lists its Plays when nothing is being searched for. The
 * install order is the one the Coach set by hand, offered on a book's own
 * page (issue #166).
 */
export type PlaybookSort = "name" | "recent" | "order";
/** Plays as a page of cards or as a list; unset lets the screen decide. */
type PlaybookLayout = "grid" | "list";

export interface LibraryBrowserState {
  readonly scrollTop: number;
  readonly focusedPlayId?: string;
  readonly query: string;
  /** Unset reads as by name. */
  readonly sort?: PlaybookSort;
  readonly layout?: PlaybookLayout;
}

/** Which Plays the sidebar lists: one Playbook's, one unit's, or all of them. */
export interface PlayListFilter {
  readonly playbookId?: string;
  readonly unit?: "offense" | "defense";
}

/**
 * How the Coach left the chrome: which panels stand open, which inspector
 * sections he unfolded, and the presets he starred or reached for lately.
 * Device-local, like favorites — it says how he works here, not what a Play
 * is (issue #64).
 */
export interface ChromeState {
  readonly inspectorOpen: boolean;
  readonly railOpen: boolean;
  /** The left sidebar (ADR 0058); unset reads as open, as the panels do. */
  readonly sidebarOpen?: boolean;
  /** The Play details card over the field (ADR 0094); unset reads as closed. */
  readonly detailsOpen?: boolean;
  /** The playback bar kept open (ADR 0094); unset reads as folded. */
  readonly playbackOpen?: boolean;
  /** What the sidebar's list of Plays is narrowed to. */
  readonly playList?: PlayListFilter;
  /** How wide the Coach dragged the sidebar (ADR 0097); unset is its own width. */
  readonly sidebarWidth?: number;
  /** The Play groups folded in the list of Plays (ADR 0098). */
  readonly closedGroups?: readonly string[];
  /** "Archived" unfolded in the list of Plays (ADR 0117); unset reads as folded. */
  readonly archivedOpen?: boolean;
  /**
   * Whether the tool rail shows each tool's name beside its glyph (issue
   * #65). Unset until the Coach chooses: a touch screen shows them, a desk
   * with a pointer keeps the original's compact rail.
   */
  readonly railLabels?: boolean;
  /**
   * Whether a line by hand is traced with the pointer held down rather than
   * clicked break by break. How this Coach draws on this device, so it is
   * remembered here rather than with any Play.
   */
  readonly freeDraw?: boolean;
  readonly open: Readonly<Record<string, boolean>>;
}

const CHROME_KEY = "chrome.v1";
/** Where a Game Plan's picker looks — this book or all of them (ADR 0067). */
const PLAN_PICK_SCOPE_KEY = "gamePlans.pickScope.v1";
const OUTPUT_PRESETS_KEY = "output.presets.v1";
const CALL_SHEET_KEY = "callSheet.v1";
const WRISTBAND_KEY = "wristband.v1";
const BOOK_KEY = "book.v1";

export const defaultChromeState: ChromeState = Object.freeze({
  inspectorOpen: true,
  railOpen: true,
  open: {},
});

function readPlayListFilter(value: unknown): PlayListFilter | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const { playbookId, unit } = value as Record<string, unknown>;
  return {
    ...(typeof playbookId === "string" ? { playbookId } : {}),
    ...(unit === "offense" || unit === "defense" ? { unit } : {}),
  };
}

function readChromeState(value: unknown): ChromeState {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return defaultChromeState;
  }
  const record = value as Record<string, unknown>;
  const open =
    record.open &&
    typeof record.open === "object" &&
    !Array.isArray(record.open)
      ? Object.fromEntries(
          Object.entries(record.open as Record<string, unknown>).filter(
            (entry): entry is [string, boolean] =>
              typeof entry[1] === "boolean",
          ),
        )
      : {};
  const playList = readPlayListFilter(record.playList);
  return {
    inspectorOpen:
      typeof record.inspectorOpen === "boolean" ? record.inspectorOpen : true,
    railOpen: typeof record.railOpen === "boolean" ? record.railOpen : true,
    ...(typeof record.sidebarOpen === "boolean"
      ? { sidebarOpen: record.sidebarOpen }
      : {}),
    ...(typeof record.detailsOpen === "boolean"
      ? { detailsOpen: record.detailsOpen }
      : {}),
    ...(typeof record.playbackOpen === "boolean"
      ? { playbackOpen: record.playbackOpen }
      : {}),
    ...(playList ? { playList } : {}),
    ...(typeof record.sidebarWidth === "number" &&
    Number.isFinite(record.sidebarWidth)
      ? { sidebarWidth: record.sidebarWidth }
      : {}),
    ...(Array.isArray(record.closedGroups)
      ? { closedGroups: readIds(record.closedGroups) }
      : {}),
    ...(record.archivedOpen === true ? { archivedOpen: true } : {}),
    ...(typeof record.railLabels === "boolean"
      ? { railLabels: record.railLabels }
      : {}),
    ...(record.freeDraw === true ? { freeDraw: true } : {}),
    open,
  };
}

const readIds = (value: unknown): readonly string[] =>
  Array.isArray(value) ? value.filter((id) => typeof id === "string") : [];

/** Anything but the whole shelf reads as the plan's own book. */
function readPlanPickScope(value: unknown): PlayPickScope {
  return value === "all" ? "all" : "book";
}

export interface ChalkLibrary {
  /** The open book. Everything below reads from it; `openPlaybook` on the runtime changes it. */
  readonly playbookId: string;
  loadSnapshot(): Promise<LibrarySnapshot | undefined>;
  listPlaybooks(): Promise<readonly PlaybookSummary[]>;
  /** Every Play on the device, across its books, for the Plays page. */
  listEveryPlaySummary(): Promise<readonly PlaySearchProjection[]>;
  getPlay(playId: string): Promise<StoredPlay | undefined>;
  getPlaybook(): Promise<Playbook | undefined>;
  savePlaybook(playbook: Playbook): Promise<void>;
  saveConcept(concept: Concept): Promise<void>;
  deleteConcept(conceptId: string): Promise<void>;
  trashPlay(playId: string): Promise<void>;
  search(query: PlaySearchQuery): Promise<readonly PlaySearchProjection[]>;
  listPlaySummaryPage(page: {
    readonly offset: number;
    readonly limit: number;
  }): Promise<PlayListPage>;
  loadDisclosure(): Promise<Readonly<Record<string, boolean>>>;
  saveDisclosure(open: Readonly<Record<string, boolean>>): Promise<void>;
  loadBrowserState(): Promise<LibraryBrowserState>;
  saveBrowserState(state: LibraryBrowserState): Promise<void>;
  loadChrome(): Promise<ChromeState>;
  saveChrome(state: ChromeState): Promise<void>;
  /**
   * Where a plan's Add plays picker looks: its own book, or every book on
   * the shelf. How this Coach gathers a plan on this device — kept beside
   * favorites and chrome, not on any plan (ADR 0067).
   */
  loadPlanPickScope(): Promise<PlayPickScope>;
  savePlanPickScope(scope: PlayPickScope): Promise<void>;
  /** The outputs the Coach ran lately, so one runs again in a click (issue #69). */
  loadOutputPresets(): Promise<readonly OutputPreset[]>;
  saveOutputPresets(presets: readonly OutputPreset[]): Promise<void>;
  /** How each plan's coordinator sheet is laid out, by plan id (issue #70). */
  loadCallSheetConfigs(): Promise<Readonly<Record<string, CallSheetConfig>>>;
  saveCallSheetConfig(planId: string, config: CallSheetConfig): Promise<void>;
  /** How each plan's wristband inserts are cut, by plan id (issue #71). */
  loadWristbandConfigs(): Promise<Readonly<Record<string, WristbandConfig>>>;
  saveWristbandConfig(planId: string, config: WristbandConfig): Promise<void>;
  /** How binders and handouts are laid out on this device (issue #72). */
  loadBookConfigs(): Promise<BookConfigs>;
  saveBookConfigs(configs: BookConfigs): Promise<void>;
  getThumbnail(key: string): Promise<ThumbnailDerivative | undefined>;
  putThumbnail(thumbnail: ThumbnailDerivative): Promise<void>;
  getUndoHistory(
    playId: string,
  ): ReturnType<ChalkLocalRepository["getUndoHistory"]>;
  listPlayVersions(
    playId: string,
  ): ReturnType<ChalkLocalRepository["listPlayVersions"]>;
  /** Game Plans: curated, numbered views of this Playbook's Plays (ADR 0042). */
  listGamePlans(): Promise<readonly GamePlan[]>;
  getGamePlan(planId: string): Promise<GamePlan | undefined>;
  saveGamePlan(plan: GamePlan): Promise<void>;
  deleteGamePlan(planId: string): Promise<void>;
  /** The frozen revisions Prepare for game writes; the packet reads these. */
  saveGamePlanRevision(revision: GamePlanRevision): Promise<void>;
  getGamePlanRevision(
    revisionId: string,
  ): Promise<GamePlanRevision | undefined>;
  listGamePlanRevisions(
    planId: string,
  ): Promise<readonly GamePlanRevisionSummary[]>;
}

const CLEAN_EXIT_KEY = "chalk.session.cleanExit";

function markCleanExit(sessionId: string): void {
  unlessBrowserRefuses(
    () => localStorage.setItem(CLEAN_EXIT_KEY, sessionId),
    undefined,
  );
}

/**
 * An interrupted session whose id was written at pagehide ended cleanly; the
 * IndexedDB marker simply did not get to commit before the page went away.
 */
export function reconcileCleanExit(
  recovery: SessionRecovery,
  storage: Pick<Storage, "getItem"> | undefined = safeLocalStorage(),
): SessionRecovery {
  if (!recovery.interrupted || recovery.previousSessionId === undefined) {
    return recovery;
  }
  return unlessBrowserRefuses(
    () =>
      storage?.getItem(CLEAN_EXIT_KEY) === recovery.previousSessionId
        ? { interrupted: false }
        : recovery,
    recovery,
  );
}

function safeLocalStorage(): Storage | undefined {
  return unlessBrowserRefuses(() => globalThis.localStorage, undefined);
}

/** What one `movePlaysTo` did: each original and the copy that took its place. */
export interface PlayMove {
  readonly playbookId: string;
  readonly moved: readonly { readonly from: string; readonly to: string }[];
  /** Concepts the move made in the book the Plays went to. */
  readonly concepts: readonly string[];
}

export interface ChalkRuntime {
  readonly editorStore: EditorStore;
  readonly repository: ChalkLocalRepository;
  readonly recovery: SessionRecovery;
  readonly storage: StorageHealth;
  readonly library: ChalkLibrary;
  /**
   * This device had no Play and no second Playbook when Chalk opened, so the
   * blank Play on screen is the Coach's first.
   */
  readonly opensOnFirstPlay?: boolean;
  /** What the Coach had saved and starred when this session opened. */
  readonly coachSets: CoachSets;
  /** What naming one of the open book's Plays needs to know (ADR 0105). */
  namingBook(this: void, playId: string): NamingBook;
  /**
   * Opens another book on this device: the library, its sets and its plans
   * read from it from here on, and a reload comes back to it. Returns the
   * sets the Coach saved into that book. The open Play is not changed here;
   * the caller opens one of the book's, or starts one.
   */
  openPlaybook(playbookId: string): Promise<readonly Formation[]>;
  /**
   * Saves a new, empty Playbook under the name the Coach gave it, beside the
   * books already on this device, and returns its id. It is not opened here.
   */
  createPlaybook(name: string): Promise<string>;
  /** Names a book on this device, whether or not it is the open one. */
  renamePlaybook(playbookId: string, name: string): Promise<void>;
  /**
   * Puts a stored Play in a Play group of its book (ADR 0098): one named by
   * its id, or a new one under a name. With no group the Play leaves the one
   * it is in.
   */
  groupPlay(
    playbookId: string,
    playId: string,
    group: { readonly id: string } | { readonly name: string } | undefined,
  ): Promise<void>;
  renamePlayGroup(
    playbookId: string,
    groupId: string,
    name: string,
  ): Promise<void>;
  /** Ends a Play group. Its Plays stay in the book. */
  removePlayGroup(playbookId: string, groupId: string): Promise<void>;
  /**
   * Puts a Play away under "Archived" in the list of Plays, or brings it
   * back (ADR 0117). The Play itself does not change.
   */
  setPlayArchived(
    playbookId: string,
    playId: string,
    archived: boolean,
  ): Promise<void>;
  /**
   * Copies a Play inside its own book, into the Play group it is in, and
   * returns the copy. The Play in the editor stays open.
   */
  duplicatePlay(playId: string): Promise<PlayDocument>;
  /**
   * Shows the two Plays "Keep both as separate Plays" leaves in one Play
   * group: the one the first is in, or a new group under its name.
   */
  groupKeptPlays(playId: string, copyId: string): Promise<void>;
  /**
   * Copies a whole book under a new name — its Plays, Concepts, saved sets
   * and fronts, install order and Game plans — and returns the copy's id.
   */
  duplicatePlaybook(playbookId: string, name: string): Promise<string>;
  /** Puts a book away on the shelf, or brings it back; nothing is removed. */
  setPlaybookArchived(playbookId: string, archived: boolean): Promise<void>;
  /** Removes a book that is not open; its Plays go to the Trash. */
  deletePlaybook(playbookId: string): Promise<void>;
  /**
   * Copies a Play into another book, keeping its Type, Concept and saved
   * set, and returns the copy.
   */
  copyPlayTo(playId: string, playbookId: string): Promise<StoredPlay>;
  /**
   * Copies a Play as `copyPlayTo` does, and says which Concepts the copy
   * brought with it, so an Undo can take those back too.
   */
  addPlayTo(
    playId: string,
    playbookId: string,
  ): Promise<{ readonly copyId: string; readonly concepts: readonly string[] }>;
  /** Copies a Play into another book and puts the original in the Trash. */
  movePlayTo(playId: string, playbookId: string): Promise<StoredPlay>;
  /**
   * Moves several Plays into one book in one step, the way `movePlayTo`
   * moves one, and says what it did so `undoPlayMove` can put them back. A
   * Play already in that book stays where it is.
   */
  movePlaysTo(
    playIds: readonly string[],
    playbookId: string,
  ): Promise<PlayMove>;
  /**
   * Puts back every Play one `movePlaysTo` moved: the copies go to the
   * Trash, the originals come out of it, and a Concept the move made in the
   * other book goes.
   */
  undoPlayMove(move: PlayMove): Promise<void>;
  /**
   * Puts Plays in the Trash, in whichever books they are kept, and says
   * which went so `restorePlays` can bring them back.
   */
  trashPlays(playIds: readonly string[]): Promise<readonly string[]>;
  /** Brings Plays back out of the Trash, to the books they were in. */
  restorePlays(playIds: readonly string[]): Promise<void>;
  /**
   * Names a Play that is not open in the editor, in whichever book it is
   * kept. The Play in the editor is named through its store, so its undo
   * history and save state stay its own.
   */
  renamePlay(playId: string, name: string): Promise<void>;
  /** Fires after a local commit so background sync can drain. */
  subscribeLocalEdit(listener: () => void): () => void;
  /**
   * Sync stored another device's record of a Playbook. The app reads its
   * list of Plays again, since a Playbook's name and Play groups are in it.
   */
  notifyPlaybookChanged(): void;
  subscribePlaybookChanged(listener: () => void): () => void;
  /** Keeps a set the Coach named, so it is there the next time he opens Chalk. */
  saveCoachFormation(formation: Formation): Promise<void>;
  removeCoachFormation(formationId: string): Promise<void>;
  setFavoriteFormations(ids: readonly string[]): Promise<void>;
  setFavoriteCalls(ids: readonly string[]): Promise<void>;
  /** Frees the disposable previews and search projections Chalk can rebuild. */
  releaseDerivedStorage(): Promise<StorageHealth>;
  /** Encrypts the Coach's work on this device before it becomes a file. */
  exportEncryptedBackup(passphrase: string): Promise<string>;
  /**
   * Restores a backup without overwriting newer local work; a Play the Coach
   * edited after the backup was written is kept.
   */
  importEncryptedBackup(
    contents: string,
    passphrase: string,
  ): Promise<BackupImportResult>;
  putImage(image: LocalImageBlob): Promise<void>;
  getImage(hash: string): Promise<LocalImageBlob | undefined>;
  listImages(): Promise<readonly LocalImageBlob[]>;
  markImageUploaded(hash: string, uploadedAtMs: number): Promise<void>;
  /** Present when a Convex deployment URL is configured. */
  readonly shareCloud?: ShareCloudPort;
  /** Sign-out path that discards this account's IndexedDB and reloads. */
  destroyLocalData(): Promise<void>;
}

export function emptyLibrarySnapshot(
  playbookId = DEFAULT_PLAYBOOK_ID,
): LibrarySnapshot {
  return {
    playbook: blankPlaybook(playbookId),
    concepts: [],
    members: [],
  };
}

/**
 * Parity and interaction tests still need the Stick family on a fresh device.
 * Product boot stays blank unless this opt-in is set before the runtime opens.
 */
function preferStarterSeed(
  storage: Pick<Storage, "getItem"> | undefined = unlessBrowserRefuses(
    () => globalThis.sessionStorage,
    undefined,
  ),
  search = globalThis.location?.search ?? "",
): boolean {
  return (
    unlessBrowserRefuses(
      () => storage?.getItem("chalk.seedStarter") === "1",
      false,
    ) || new URLSearchParams(search).get("seed") === "starter"
  );
}

async function mostRecentStoredPlay(
  repository: ChalkLocalRepository,
  /** Only this book's Plays, when the Coach chose a book from the shelf. */
  within?: string,
): Promise<StoredPlay | undefined> {
  const playbooks = (await repository.listPlaybooks()).filter(
    (playbook) => within === undefined || playbook.id === within,
  );
  let best: { playId: string; updatedAtMs: number } | undefined;
  for (const playbook of playbooks) {
    const members = await repository.listPlaySummaries(playbook.id);
    for (const member of members) {
      if (
        !best ||
        member.updatedAtMs > best.updatedAtMs ||
        (member.updatedAtMs === best.updatedAtMs &&
          member.playId === stickThunderPlay.id)
      ) {
        best = { playId: member.playId, updatedAtMs: member.updatedAtMs };
      }
    }
  }
  return best ? repository.getPlay(best.playId) : undefined;
}

/** The Play a phone's tab had open, unless it has left its Playbook since. */
async function storedPhonePlay(
  repository: ChalkLocalRepository,
): Promise<StoredPlay | undefined> {
  const playId = readPhonePlay();
  const stored = playId ? await repository.getPlay(playId) : undefined;
  if (!stored) return undefined;
  const members = await repository.listPlaySummaries(
    stored.document.playbookId,
  );
  return members.some((member) => member.playId === stored.id)
    ? stored
    : undefined;
}

/** Where the device notes which release built its search projections. */
const SEARCH_PROJECTION_VERSION_KEY = "searchProjections.version.v1";

/**
 * Projections are derived and rebuildable (ADR 0036). When a release teaches
 * them something new — the set a Play stands in, the lines drawn on it — a
 * device that built its records earlier rebuilds them once, here, so the
 * book's filters never read a partial record as a Play with nothing on it.
 */
async function rebuildStaleSearchProjections(
  repository: ChalkLocalRepository,
): Promise<void> {
  const noted = await repository.getPreference(SEARCH_PROJECTION_VERSION_KEY);
  if (noted?.value === SEARCH_PROJECTION_VERSION) return;
  await repository.rebuildSearchProjections();
  await repository.setPreference({
    key: SEARCH_PROJECTION_VERSION_KEY,
    value: SEARCH_PROJECTION_VERSION,
    updatedAtMs: Date.now(),
  });
}

async function ensurePlaybookRecord(
  repository: ChalkLocalRepository,
  playbookId: string,
): Promise<void> {
  if (await repository.getPlaybook(playbookId)) return;
  await repository.savePlaybookRecord(blankPlaybook(playbookId, Date.now()));
}

export function repositoryPersistence(
  repository: ChalkLocalRepository,
  onCommitted: () => void = () => {},
): EditorPersistence {
  return {
    commitPlay: async (input) => {
      await ensurePlaybookRecord(repository, input.play.playbookId);
      const receipt = await repository.commitPlay(input);
      onCommitted();
      return receipt;
    },
    createNamedVersion: (input) => repository.createNamedVersion(input),
    listPlayVersions: (playId) => repository.listPlayVersions(playId),
    loadVersionDocument: async (revisionId) =>
      (await repository.getRevision(revisionId))?.document,
  };
}

interface InitialEditorDocument {
  readonly document: PlayDocument;
  readonly documentHash: string;
  readonly storedPlay?: StoredPlay;
  readonly playbookId: string;
  readonly firstPlay?: boolean;
}

async function resolveInitialEditorDocument(
  repository: ChalkLocalRepository,
  seedStarter: boolean,
): Promise<InitialEditorDocument> {
  const playbooks = await repository.listPlaybooks();
  if (playbooks.length === 0 && seedStarter) {
    await repository.savePlaybook(starterPlaybookEnvelope());
    const seeded = await repository.getPlay(stickThunderPlay.id);
    if (!seeded) {
      throw new Error("Chalk could not initialize the starter Play.");
    }
    return {
      document: seeded.document,
      documentHash: seeded.documentHash,
      storedPlay: seeded,
      playbookId: seeded.document.playbookId,
    };
  }

  const chosen = (await repository.getPreference(OPEN_PLAYBOOK_KEY))?.value;
  const chosenId =
    typeof chosen === "string" && playbooks.some(({ id }) => id === chosen)
      ? chosen
      : undefined;

  // The Play in the address wins. A phone that was in a Play goes back to it
  // (ADR 0096). Next comes the Play last on screen, when it is in the book
  // the Coach opened last. Then that book's Play he last changed.
  const resumeOf = (resumed: StoredPlay): InitialEditorDocument => ({
    document: resumed.document,
    documentHash: resumed.documentHash,
    storedPlay: resumed,
    playbookId: resumed.document.playbookId,
  });
  const inABook = async (
    playId: string | undefined,
  ): Promise<StoredPlay | undefined> => {
    const resumed = playId ? await repository.getPlay(playId) : undefined;
    if (!resumed || resumed.deletedAtMs !== undefined) return undefined;
    const bookId = resumed.document.playbookId;
    return playbooks.some(({ id }) => id === bookId) ? resumed : undefined;
  };
  const addressed = await inABook(
    typeof globalThis.location?.pathname === "string"
      ? parseLocationPlace(globalThis.location.pathname)?.playId
      : undefined,
  );
  if (addressed) return resumeOf(addressed);
  const onPhone = await storedPhonePlay(repository);
  if (onPhone) return resumeOf(onPhone);
  const lastShown = await inABook(readSavedPlace()?.playId);
  if (lastShown && (!chosenId || lastShown.document.playbookId === chosenId)) {
    return resumeOf(lastShown);
  }

  const storedPlay = await mostRecentStoredPlay(repository, chosenId);
  if (storedPlay) {
    return {
      document: storedPlay.document,
      documentHash: storedPlay.documentHash,
      storedPlay,
      playbookId: storedPlay.document.playbookId,
    };
  }

  const playbookId = chosenId ?? playbooks[0]?.id ?? DEFAULT_PLAYBOOK_ID;
  const fieldProfile =
    (await repository.getPlaybook(playbookId))?.fieldProfiles[0] ??
    highSchoolFieldProfile;
  const document = emptyPlayDocument({
    playbookId,
    fieldProfile,
  });
  return {
    document,
    documentHash: await canonicalSha256(document),
    playbookId,
    firstPlay: playbooks.length <= 1,
  };
}

export function createMemoryLibrary(
  snapshot: LibrarySnapshot = emptyLibrarySnapshot(),
  plays: readonly StoredPlay[] = [],
): ChalkLibrary {
  let current = snapshot;
  const stored = new Map(plays.map((play) => [play.id, play]));
  let disclosure: Record<string, boolean> = {};
  let browser: LibraryBrowserState = { scrollTop: 0, query: "" };
  let chrome: ChromeState = defaultChromeState;
  let pickScope: PlayPickScope = "book";
  let outputPresets: readonly OutputPreset[] = [];
  let callSheets: Record<string, CallSheetConfig> = {};
  let wristbands: Record<string, WristbandConfig> = {};
  let books: BookConfigs = defaultBookConfigs;
  const gamePlans = new Map<string, GamePlan>();
  const gamePlanRevisions = new Map<string, GamePlanRevision>();
  return {
    playbookId: current.playbook.id,
    loadSnapshot() {
      return Promise.resolve(current);
    },
    listEveryPlaySummary() {
      return Promise.resolve(current.members);
    },
    listPlaybooks() {
      return Promise.resolve([
        {
          id: current.playbook.id,
          name: current.playbook.name,
          playCount: current.members.length,
          offenseCount: current.members.filter(({ unit }) => unit !== "defense")
            .length,
          defenseCount: current.members.filter(({ unit }) => unit === "defense")
            .length,
          updatedAtMs: current.playbook.updatedAtMs,
          defaultFieldProfileId: current.playbook.defaultFieldProfileId,
        },
      ]);
    },
    getPlay(playId) {
      return Promise.resolve(stored.get(playId));
    },
    getPlaybook() {
      return Promise.resolve(current.playbook);
    },
    savePlaybook(playbook) {
      current = { ...current, playbook };
      return Promise.resolve();
    },
    saveConcept(concept) {
      const rest = current.concepts.filter(({ id }) => id !== concept.id);
      current = { ...current, concepts: [...rest, concept] };
      return Promise.resolve();
    },
    deleteConcept(conceptId) {
      current = {
        ...current,
        concepts: current.concepts.filter(({ id }) => id !== conceptId),
      };
      return Promise.resolve();
    },
    trashPlay(playId) {
      stored.delete(playId);
      current = {
        ...current,
        members: current.members.filter((member) => member.playId !== playId),
      };
      return Promise.resolve();
    },
    search(query) {
      const hits = new Set(
        searchPlays(current.members, query).map(({ playId }) => playId),
      );
      return Promise.resolve(
        current.members.filter((member) => hits.has(member.playId)),
      );
    },
    listPlaySummaryPage(page) {
      return Promise.resolve({
        offset: page.offset,
        limit: page.limit,
        total: current.members.length,
        items: current.members.slice(page.offset, page.offset + page.limit),
      });
    },
    loadDisclosure() {
      return Promise.resolve(disclosure);
    },
    saveDisclosure(open) {
      disclosure = { ...open };
      return Promise.resolve();
    },
    loadBrowserState() {
      return Promise.resolve(browser);
    },
    saveBrowserState(state) {
      browser = state;
      return Promise.resolve();
    },
    loadChrome() {
      return Promise.resolve(chrome);
    },
    saveChrome(state) {
      chrome = state;
      return Promise.resolve();
    },
    loadPlanPickScope() {
      return Promise.resolve(pickScope);
    },
    savePlanPickScope(scope) {
      pickScope = scope;
      return Promise.resolve();
    },
    loadOutputPresets() {
      return Promise.resolve(outputPresets);
    },
    saveOutputPresets(presets) {
      outputPresets = presets;
      return Promise.resolve();
    },
    loadCallSheetConfigs() {
      return Promise.resolve(callSheets);
    },
    saveCallSheetConfig(planId, config) {
      callSheets = { ...callSheets, [planId]: config };
      return Promise.resolve();
    },
    loadWristbandConfigs() {
      return Promise.resolve(wristbands);
    },
    saveWristbandConfig(planId, config) {
      wristbands = { ...wristbands, [planId]: config };
      return Promise.resolve();
    },
    loadBookConfigs() {
      return Promise.resolve(books);
    },
    saveBookConfigs(configs) {
      books = configs;
      return Promise.resolve();
    },
    getThumbnail() {
      return Promise.resolve(undefined);
    },
    putThumbnail() {
      return Promise.resolve();
    },
    getUndoHistory() {
      return Promise.resolve(undefined);
    },
    listPlayVersions() {
      return Promise.resolve([]);
    },
    listGamePlans() {
      return Promise.resolve(
        [...gamePlans.values()].sort(
          (left, right) => right.updatedAtMs - left.updatedAtMs,
        ),
      );
    },
    getGamePlan(planId) {
      return Promise.resolve(gamePlans.get(planId));
    },
    saveGamePlan(plan) {
      gamePlans.set(plan.id, plan);
      return Promise.resolve();
    },
    deleteGamePlan(planId) {
      gamePlans.delete(planId);
      for (const [id, revision] of gamePlanRevisions) {
        if (revision.planId === planId) gamePlanRevisions.delete(id);
      }
      return Promise.resolve();
    },
    saveGamePlanRevision(revision) {
      gamePlanRevisions.set(revision.id, revision);
      return Promise.resolve();
    },
    getGamePlanRevision(revisionId) {
      return Promise.resolve(gamePlanRevisions.get(revisionId));
    },
    listGamePlanRevisions(planId) {
      return Promise.resolve(
        [...gamePlanRevisions.values()]
          .filter((revision) => revision.planId === planId)
          .sort((left, right) => right.createdAtMs - left.createdAtMs)
          .map(gamePlanRevisionSummary),
      );
    },
  };
}

export async function createBrowserRuntime(): Promise<ChalkRuntime> {
  const repository: ChalkLocalRepository = createDexieLocalRepository({
    databaseName: openedDatabase,
  });
  await repository.open();

  const sessionId = createStableId("session");
  const recovery = reconcileCleanExit(await repository.beginSession(sessionId));
  // A session that ends cleanly leaves no recovery notice behind. The
  // IndexedDB delete may not land before a reload or an update takes the
  // page, so the same fact is also written synchronously where unload can
  // always reach it; startup reads both.
  globalThis.addEventListener?.("pagehide", () => {
    markCleanExit(sessionId);
    void repository.endSession();
  });

  await repository.requestPersistentStorage();
  // Upgrade anything an earlier release wrote before the Coach touches it.
  await repository.upgradeStoredPlays();
  await repository.upgradeLetterOnlyDefenders();
  await repository.purgeExpiredTrash();
  await rebuildStaleSearchProjections(repository);
  // Playbooks and Concepts changed before Chalk sent their records wait in
  // the queue from here on, for the Coach's first sign-in (ADRs 0102, 0109).
  await queuePlaybookRecordsOnce(repository);
  await queueConceptsOnce(repository);

  const initial = await resolveInitialEditorDocument(
    repository,
    preferStarterSeed(),
  );
  // Reassigned by openPlaybook; every closure below reads it when it runs.
  let playbookId = initial.playbookId;
  const localEditListeners = new Set<() => void>();
  const playbookChangedListeners = new Set<() => void>();

  /**
   * The open book as a Play is named in it: the sets the Coach saved, and
   * each Play's name by its id. Kept in memory because an edit is named in
   * the same step as it is made.
   */
  let savedSets: readonly Formation[] = [];
  const playNames = new Map<string, string>();
  /** Only numbers a new name, so nothing waits for it and a failure costs a number. */
  const readBookNames = (): void => {
    repository.listPlaySummaries(playbookId).then(
      (plays) => {
        playNames.clear();
        for (const { playId, name } of plays) playNames.set(playId, name);
      },
      (error: unknown) =>
        console.error("Chalk could not read this Playbook's names.", error),
    );
  };
  const namingBook = (playId: string): NamingBook => ({
    formations: savedSets,
    taken: new Set(
      [...playNames].filter(([id]) => id !== playId).map(([, name]) => name),
    ),
  });

  const persistence = repositoryPersistence(repository, () => {
    const { id, name } = editorStore.getSnapshot().document;
    playNames.set(id, name);
    for (const listener of localEditListeners) listener();
  });

  /**
   * Stores a Playbook the Coach changed and queues its record for his other
   * devices: its name, install order, Play groups and settings.
   */
  const commitBook = async (book: Playbook): Promise<void> => {
    await repository.commitPlaybookRecord(book, createStableId("mutation"));
    for (const listener of localEditListeners) listener();
  };

  const editorStore = createEditorStore({
    initialDocument: initial.document,
    initialDocumentHash: initial.documentHash,
    initialDocumentPersisted: initial.storedPlay !== undefined,
    initialUndoHistory: initial.storedPlay
      ? await repository.getUndoHistory(initial.storedPlay.id)
      : undefined,
    initialVersions: initial.storedPlay
      ? await repository.listPlayVersions(initial.storedPlay.id)
      : [],
    persistence,
    nameAfterEdit: (before, after) =>
      isNamedByChalk(after)
        ? playNameAfterEdit(before, after, namingBook(after.id))
        : undefined,
  });

  const [coachFormations, favoriteFormations, favoriteCalls] =
    await Promise.all([
      repository.listFormations(playbookId),
      repository.getPreference(FAVORITE_FORMATIONS_KEY),
      repository.getPreference(FAVORITE_CALLS_KEY),
    ]);

  savedSets = coachFormations;
  readBookNames();

  const rememberIds = async (key: string, ids: readonly string[]) => {
    await repository.setPreference({
      key,
      value: [...ids],
      updatedAtMs: Date.now(),
    });
  };

  const rememberJson = async (key: string, value: unknown) => {
    await repository.setPreference({
      key,
      value: value as never,
      updatedAtMs: Date.now(),
    });
  };

  const enqueuePut = async (
    entityKind: "play" | "formation",
    payload: PlayDocument | Formation,
  ) => {
    const now = Date.now();
    await repository.enqueueSyncMutation({
      id: createStableId("mutation"),
      entityKind,
      entityId: payload.id,
      operation: "put",
      payloadHash: await canonicalSha256(payload),
      payload,
      status: "pending",
      attempts: 0,
      createdAtMs: now,
      nextAttemptAtMs: now,
    });
  };

  const bookOrThrow = async (id: string) => {
    const contents = await repository.loadPlaybookContents(id);
    if (!contents)
      throw new Error(`There is no Playbook ${id} on this device.`);
    return contents;
  };

  /**
   * Writes a book's Play groups. A Play that has left the book or gone to
   * the Trash since leaves its group here, so no group is kept by a Play the
   * list cannot show.
   */
  const writePlayGroups = async (
    id: string,
    change: (book: Playbook) => Playbook,
  ): Promise<void> => {
    const [{ playbook }, plays] = await Promise.all([
      bookOrThrow(id),
      repository.listPlaySummaries(id),
    ]);
    await commitBook(
      keepLivePlaysInGroups(
        change(playbook),
        new Set(plays.map(({ playId }) => playId)),
      ),
    );
  };

  const notifyPlaybookChanged = (): void => {
    readBookNames();
    for (const listener of playbookChangedListeners) listener();
  };

  const copyPlay = async (
    playId: string,
    target: string,
  ): Promise<StoredPlay> => {
    const stored = await repository.getPlay(playId);
    if (!stored || stored.deletedAtMs !== undefined) {
      throw new Error(`There is no Play ${playId} on this device.`);
    }
    const [from, to] = await Promise.all([
      bookOrThrow(stored.playbookId),
      bookOrThrow(target),
    ]);
    const transfer = copyPlayInto({
      play: stored.document,
      from,
      to,
      id: createStableId("play"),
      createId: createStableId,
    });
    await commitBook({
      ...(transfer.playbook ?? to.playbook),
      updatedAtMs: Date.now(),
    });
    for (const concept of transfer.concepts) {
      await repository.commitConcept(concept, createStableId("mutation"));
    }
    for (const formation of transfer.formations) {
      await repository.saveFormation(formation);
      await enqueuePut("formation", formation);
    }
    await repository.commitPlay({
      play: transfer.play,
      mutation: { id: createStableId("mutation") },
    });
    for (const listener of localEditListeners) listener();
    const copy = await repository.getPlay(transfer.play.id);
    if (!copy) throw new Error("Chalk could not copy the Play.");
    return copy;
  };

  const library: ChalkLibrary = {
    get playbookId() {
      return playbookId;
    },
    async loadSnapshot() {
      const contents = await repository.loadPlaybookContents(playbookId);
      if (!contents) return undefined;
      return {
        playbook: contents.playbook,
        concepts: contents.concepts,
        members: await repository.listPlaySummaries(playbookId),
      };
    },
    listPlaybooks: () => repository.listPlaybooks(),
    // An empty query with no book filter is every live projection.
    listEveryPlaySummary: () => repository.searchPlays({}),
    getPlay: (playId) => repository.getPlay(playId),
    getPlaybook: () => repository.getPlaybook(playbookId),
    savePlaybook: (playbook) => commitBook(playbook),
    async saveConcept(concept) {
      await repository.commitConcept(concept, createStableId("mutation"));
      for (const listener of localEditListeners) listener();
    },
    deleteConcept: (conceptId) => repository.deleteConcept(conceptId),
    async trashPlay(playId) {
      await repository.movePlayToTrash(playId);
      playNames.delete(playId);
    },
    search: (query) =>
      repository.searchPlays({
        ...query,
        filters: { playbookId, ...query.filters },
      }),
    listPlaySummaryPage: (page) =>
      repository.listPlaySummaryPage(playbookId, page),
    async loadDisclosure() {
      const stored = await repository.getPreference(LIBRARY_OPEN_KEY);
      return stored?.value &&
        typeof stored.value === "object" &&
        !Array.isArray(stored.value)
        ? (stored.value as Record<string, boolean>)
        : {};
    },
    async saveDisclosure(open) {
      await rememberJson(LIBRARY_OPEN_KEY, open);
    },
    async loadBrowserState() {
      const stored = await repository.getPreference(LIBRARY_BROWSER_KEY);
      const value = stored?.value;
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        return { scrollTop: 0, query: "" };
      }
      const record = value as Record<string, unknown>;
      return {
        scrollTop: typeof record.scrollTop === "number" ? record.scrollTop : 0,
        query: typeof record.query === "string" ? record.query : "",
        ...(typeof record.focusedPlayId === "string"
          ? { focusedPlayId: record.focusedPlayId }
          : {}),
        ...(record.sort === "name" ||
        record.sort === "recent" ||
        record.sort === "order"
          ? { sort: record.sort }
          : {}),
        ...(record.layout === "grid" || record.layout === "list"
          ? { layout: record.layout }
          : {}),
      };
    },
    async saveBrowserState(state) {
      await rememberJson(LIBRARY_BROWSER_KEY, state);
    },
    async loadChrome() {
      return readChromeState(
        (await repository.getPreference(CHROME_KEY))?.value,
      );
    },
    async saveChrome(state) {
      await rememberJson(CHROME_KEY, state);
    },
    async loadPlanPickScope() {
      return readPlanPickScope(
        (await repository.getPreference(PLAN_PICK_SCOPE_KEY))?.value,
      );
    },
    async savePlanPickScope(scope) {
      await rememberJson(PLAN_PICK_SCOPE_KEY, scope);
    },
    async loadOutputPresets() {
      return readOutputPresets(
        (await repository.getPreference(OUTPUT_PRESETS_KEY))?.value,
      );
    },
    async saveOutputPresets(presets) {
      await rememberJson(OUTPUT_PRESETS_KEY, presets);
    },
    async loadCallSheetConfigs() {
      return readCallSheetConfigs(
        (await repository.getPreference(CALL_SHEET_KEY))?.value,
      );
    },
    async saveCallSheetConfig(planId, config) {
      const current = readCallSheetConfigs(
        (await repository.getPreference(CALL_SHEET_KEY))?.value,
      );
      await rememberJson(CALL_SHEET_KEY, { ...current, [planId]: config });
    },
    async loadWristbandConfigs() {
      return readWristbandConfigs(
        (await repository.getPreference(WRISTBAND_KEY))?.value,
      );
    },
    async saveWristbandConfig(planId, config) {
      const current = readWristbandConfigs(
        (await repository.getPreference(WRISTBAND_KEY))?.value,
      );
      await rememberJson(WRISTBAND_KEY, { ...current, [planId]: config });
    },
    async loadBookConfigs() {
      return readBookConfigs((await repository.getPreference(BOOK_KEY))?.value);
    },
    async saveBookConfigs(configs) {
      await rememberJson(BOOK_KEY, configs);
    },
    getThumbnail: (key) => repository.getThumbnail(key),
    putThumbnail: (thumbnail) => repository.putThumbnail(thumbnail),
    getUndoHistory: (playId) => repository.getUndoHistory(playId),
    listPlayVersions: (playId) => repository.listPlayVersions(playId),
    listGamePlans: () => repository.listGamePlans(playbookId),
    getGamePlan: (planId) => repository.getGamePlan(planId),
    saveGamePlan: (plan) => repository.saveGamePlan(plan),
    deleteGamePlan: (planId) => repository.deleteGamePlan(planId),
    saveGamePlanRevision: (revision) =>
      repository.saveGamePlanRevision(revision),
    getGamePlanRevision: (revisionId) =>
      repository.getGamePlanRevision(revisionId),
    listGamePlanRevisions: (planId) => repository.listGamePlanRevisions(planId),
  };

  return {
    opensOnFirstPlay: initial.firstPlay === true,
    editorStore,
    repository,
    recovery,
    storage: await repository.storageHealth(),
    library,
    coachSets: {
      formations: coachFormations,
      favoriteFormationIds: readIds(favoriteFormations?.value),
      favoriteCallIds: readIds(favoriteCalls?.value),
    },
    namingBook,
    async openPlaybook(next) {
      if (!(await repository.getPlaybook(next))) {
        throw new Error(`There is no Playbook ${next} on this device.`);
      }
      playbookId = next;
      await rememberJson(OPEN_PLAYBOOK_KEY, next);
      readBookNames();
      savedSets = await repository.listFormations(next);
      return savedSets;
    },
    async createPlaybook(name) {
      const book = {
        ...blankPlaybook(createStableId("playbook"), Date.now()),
        name: name.trim(),
      };
      await commitBook(book);
      return book.id;
    },
    async renamePlaybook(id, name) {
      const { playbook } = await bookOrThrow(id);
      await commitBook({
        ...playbook,
        name: name.trim(),
        updatedAtMs: Date.now(),
      });
    },
    groupPlay: (id, playId, group) =>
      writePlayGroups(id, (book) =>
        group === undefined
          ? takePlayFromGroup(book, playId)
          : "id" in group
            ? putPlayInGroup(book, playId, group.id)
            : startPlayGroup(
                book,
                { id: createStableId("group"), name: group.name.trim() },
                playId,
              ),
      ),
    renamePlayGroup: (id, groupId, name) =>
      writePlayGroups(id, (book) =>
        renamePlayGroup(book, groupId, name.trim()),
      ),
    removePlayGroup: (id, groupId) =>
      writePlayGroups(id, (book) => removePlayGroup(book, groupId)),
    async setPlayArchived(id, playId, archived) {
      const { playbook } = await bookOrThrow(id);
      await commitBook(setPlayArchived(playbook, playId, archived));
    },
    async duplicatePlay(playId) {
      const stored = await repository.getPlay(playId);
      if (!stored || stored.deletedAtMs !== undefined) {
        throw new Error(`There is no Play ${playId} on this device.`);
      }
      const id = stored.playbookId;
      const plays = await repository.listPlaySummaries(id);
      // The Play in the editor can be an edit ahead of what is stored.
      const open = editorStore.getSnapshot().document;
      const copy = standaloneCopy(
        open.id === playId ? open : stored.document,
        plays.map(({ name }) => name),
      );
      await repository.commitPlay({
        play: copy,
        mutation: { id: createStableId("mutation") },
      });
      const group = playGroupOf((await bookOrThrow(id)).playbook, playId);
      if (group) {
        await writePlayGroups(id, (book) =>
          putPlayInGroup(book, copy.id, group.id),
        );
      }
      if (id === playbookId) playNames.set(copy.id, copy.name);
      for (const listener of localEditListeners) listener();
      return copy;
    },
    async groupKeptPlays(playId, copyId) {
      const stored = await repository.getPlay(playId);
      if (!stored || stored.deletedAtMs !== undefined) return;
      await writePlayGroups(stored.playbookId, (book) => {
        const group = playGroupOf(book, playId);
        if (group) return putPlayInGroup(book, copyId, group.id);
        const id = createStableId("group");
        return putPlayInGroup(
          startPlayGroup(book, { id, name: stored.document.name }, playId),
          copyId,
          id,
        );
      });
      notifyPlaybookChanged();
    },
    async duplicatePlaybook(id, name) {
      const [envelope, gamePlans] = await Promise.all([
        repository.loadPlaybook(id),
        repository.listGamePlans(id),
      ]);
      if (!envelope) {
        throw new Error(`There is no Playbook ${id} on this device.`);
      }
      const copy = duplicatePlaybook({
        envelope,
        gamePlans,
        name,
        createId: createStableId,
        nowMs: Date.now(),
      });
      await repository.savePlaybook(copy.envelope);
      await repository.commitPlaybookRecord(
        copy.envelope.playbook,
        createStableId("mutation"),
      );
      for (const plan of copy.gamePlans) await repository.saveGamePlan(plan);
      for (const concept of copy.envelope.concepts) {
        await repository.commitConcept(concept, createStableId("mutation"));
      }
      for (const formation of copy.envelope.formations) {
        await enqueuePut("formation", formation);
      }
      for (const play of copy.envelope.plays) await enqueuePut("play", play);
      for (const listener of localEditListeners) listener();
      return copy.envelope.playbook.id;
    },
    async setPlaybookArchived(id, archived) {
      const { playbook } = await bookOrThrow(id);
      const { archivedAtMs: _was, ...rest } = playbook;
      void _was;
      await commitBook(archived ? { ...rest, archivedAtMs: Date.now() } : rest);
    },
    async deletePlaybook(id) {
      if (id === playbookId) {
        throw new Error("Open another playbook before deleting this one.");
      }
      await repository.deletePlaybook(id);
    },
    copyPlayTo: copyPlay,
    async addPlayTo(playId, target) {
      const before = new Set(
        (await bookOrThrow(target)).concepts.map(({ id }) => id),
      );
      const copy = await copyPlay(playId, target);
      const concepts = (await bookOrThrow(target)).concepts
        .filter(({ id }) => !before.has(id))
        .map(({ id }) => id);
      return { copyId: copy.document.id, concepts };
    },
    async movePlayTo(playId, target) {
      const copy = await copyPlay(playId, target);
      await repository.movePlayToTrash(playId);
      readBookNames();
      return copy;
    },
    async movePlaysTo(playIds, target) {
      const before = new Set(
        (await bookOrThrow(target)).concepts.map(({ id }) => id),
      );
      const moved: { from: string; to: string }[] = [];
      for (const playId of new Set(playIds)) {
        const stored = await repository.getPlay(playId);
        if (!stored || stored.deletedAtMs !== undefined) continue;
        if (stored.playbookId === target) continue;
        const copy = await copyPlay(playId, target);
        await repository.movePlayToTrash(playId);
        moved.push({ from: playId, to: copy.document.id });
      }
      readBookNames();
      const concepts = (await bookOrThrow(target)).concepts
        .filter(({ id }) => !before.has(id))
        .map(({ id }) => id);
      return { playbookId: target, moved, concepts };
    },
    async undoPlayMove(move) {
      for (const { from, to } of move.moved) {
        await repository.movePlayToTrash(to);
        await repository.restorePlayFromTrash(from);
      }
      readBookNames();
      for (const conceptId of move.concepts) {
        await repository.deleteConcept(conceptId);
      }
      for (const listener of localEditListeners) listener();
    },
    async trashPlays(playIds) {
      const gone: string[] = [];
      for (const playId of new Set(playIds)) {
        const stored = await repository.getPlay(playId);
        if (!stored || stored.deletedAtMs !== undefined) continue;
        await repository.movePlayToTrash(playId);
        gone.push(playId);
      }
      if (gone.length > 0) {
        for (const listener of localEditListeners) listener();
      }
      return gone;
    },
    async restorePlays(playIds) {
      for (const playId of new Set(playIds)) {
        const stored = await repository.getPlay(playId);
        if (!stored || stored.deletedAtMs === undefined) continue;
        await repository.restorePlayFromTrash(playId);
      }
      readBookNames();
      for (const listener of localEditListeners) listener();
    },
    async renamePlay(playId, name) {
      const stored = await repository.getPlay(playId);
      if (!stored || stored.deletedAtMs !== undefined) {
        throw new Error(`There is no Play ${playId} on this device.`);
      }
      const named = name.trim();
      if (!named || named === stored.document.name) return;
      await repository.commitPlay({
        play: { ...stored.document, name: named },
        expectedDocumentHash: stored.documentHash,
        mutation: { id: createStableId("mutation") },
      });
      if (playNames.has(playId)) playNames.set(playId, named);
      for (const listener of localEditListeners) listener();
    },
    async saveCoachFormation(formation) {
      savedSets = [
        ...savedSets.filter(({ id }) => id !== formation.id),
        formation,
      ];
      await repository.saveFormation(formation);
      await repository.enqueueSyncMutation({
        id: createStableId("mutation"),
        entityKind: "formation",
        entityId: formation.id,
        operation: "put",
        payloadHash: await canonicalSha256(formation),
        payload: formation,
        status: "pending",
        attempts: 0,
        createdAtMs: Date.now(),
        nextAttemptAtMs: Date.now(),
      });
      for (const listener of localEditListeners) listener();
    },
    async removeCoachFormation(formationId) {
      savedSets = savedSets.filter(({ id }) => id !== formationId);
      await repository.deleteFormation(formationId);
    },
    async setFavoriteFormations(ids) {
      await rememberIds(FAVORITE_FORMATIONS_KEY, ids);
    },
    async setFavoriteCalls(ids) {
      await rememberIds(FAVORITE_CALLS_KEY, ids);
    },
    async releaseDerivedStorage() {
      await repository.clearDerivedData();
      await repository.rebuildSearchProjections();
      return repository.storageHealth();
    },
    async exportEncryptedBackup(passphrase) {
      const payload = await repository.exportBackup();
      return serializeEncryptedBackup(await encryptBackup(payload, passphrase));
    },
    async importEncryptedBackup(contents, passphrase) {
      const payload = await decryptBackup(
        parseEncryptedBackup(contents),
        passphrase,
      );
      const result = await repository.importBackup(payload, { mode: "merge" });
      for (const listener of playbookChangedListeners) listener();
      for (const listener of localEditListeners) listener();
      return result;
    },
    putImage: (image) => repository.putImage(image),
    getImage: (hash) => repository.getImage(hash),
    listImages: () => repository.listImages(),
    markImageUploaded: (hash, uploadedAtMs) =>
      repository.markImageUploaded(hash, uploadedAtMs),
    ...(import.meta.env.VITE_CONVEX_URL
      ? { shareCloud: createShareCloud(import.meta.env.VITE_CONVEX_URL) }
      : {}),
    subscribeLocalEdit(listener) {
      localEditListeners.add(listener);
      return () => localEditListeners.delete(listener);
    },
    notifyPlaybookChanged,
    subscribePlaybookChanged(listener) {
      playbookChangedListeners.add(listener);
      return () => playbookChangedListeners.delete(listener);
    },
    async destroyLocalData() {
      await repository.destroy();
      forgetOpened();
      forgetSavedPlace();
      // Nothing on this page has a database any more. The next load opens
      // the one Chalk still keeps, or a new one.
      window.location.reload();
    },
  };
}
