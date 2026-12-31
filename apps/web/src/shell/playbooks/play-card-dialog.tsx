/**
 * A Play's card over the Playbooks page (W-000030): the Play drawn large,
 * what it is, a walk through the Plays the page shows, and Open in editor
 * one press away. A card's menu opens it with "Preview", since a press on a
 * card opens the editor in the new shell (board 07). A sheet from the
 * bottom on a phone.
 */
import { CLASSIFICATION_SEPARATOR, type PlayDocument } from "@chalk/domain";
import type { PlaySearchProjection } from "@chalk/local-db";
import type { Presentation } from "@chalk/render";
import { useContext, useEffect, useState, type ReactNode } from "react";
import {
  Button,
  Dialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";

import type { ChalkLibrary } from "../../app/editor-runtime";
import { askToType } from "../../components/ask-to-type";
import { PlayCardDiagram } from "../../library/play-card";
import { PlaybookNameForm } from "../../library/playbooks-shelf";
import { PickerSheet } from "./picker-sheet";

/** "Offense · Dropback · Gun Trips Right": what the Play is, as its card says. */
function playKind(play: PlaySearchProjection, set?: string): string {
  const unit = play.unit === "defense" ? "Defense" : "Offense";
  const type =
    play.playTypeId === undefined
      ? undefined
      : (play.playTypeName ?? play.playTypeId);
  return [unit, type, set].filter(Boolean).join(CLASSIFICATION_SEPARATOR);
}

function usePlayDocument(
  library: ChalkLibrary,
  play: PlaySearchProjection,
): { readonly document?: PlayDocument; readonly waiting: boolean } {
  const key = `${play.playId}:${play.documentHash}`;
  const [loaded, setLoaded] = useState<{
    readonly key: string;
    readonly document?: PlayDocument;
  }>();
  useEffect(() => {
    let cancelled = false;
    library.getPlay(play.playId).then(
      (stored) => {
        if (!cancelled) setLoaded({ key, document: stored?.document });
      },
      () => {
        if (!cancelled) setLoaded({ key });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, library, play.playId]);
  return loaded?.key === key
    ? { document: loaded.document, waiting: false }
    : { waiting: true };
}

export function PlayCardDialog({
  play,
  set,
  current,
  library,
  presentation,
  place,
  more,
  onRename,
  onStep,
  onOpen,
  onClose,
}: {
  readonly play: PlaySearchProjection;
  /** The set it stands in, where the page knows it. */
  readonly set?: string;
  readonly current: boolean;
  readonly library: ChalkLibrary;
  readonly presentation: Presentation;
  /** Where it is among the Plays showing, one-based. */
  readonly place: { readonly index: number; readonly total: number };
  /** The Play's menu, as its card has it. */
  readonly more: ReactNode;
  readonly onRename?: (name: string) => Promise<void>;
  readonly onStep: (step: -1 | 1) => void;
  readonly onOpen: () => void;
  readonly onClose: () => void;
}) {
  const sheet = useContext(PickerSheet);
  const { document, waiting } = usePlayDocument(library, play);
  const [renaming, setRenaming] = useState<string>();
  const first = place.index <= 1;
  const last = place.index >= place.total;
  const notes = play.notes.trim();
  return (
    <ModalOverlay
      className={sheet ? "pb-scrim pb-sheet-scrim" : "pb-scrim pb-scrim-center"}
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className={sheet ? "pb-sheet pb-playcard" : "pb-playcard"}>
        <div
          className="pb-playcard-frame"
          onKeyDown={(event) => {
            // The arrows move the caret while the name is being typed.
            if (event.target instanceof HTMLInputElement) return;
            const step =
              event.key === "ArrowLeft"
                ? -1
                : event.key === "ArrowRight"
                  ? 1
                  : 0;
            if (step === 0 || (step < 0 ? first : last)) return;
            event.preventDefault();
            onStep(step);
          }}
        >
          <Dialog
            aria-label={play.name}
            className="pb-playcard-body"
            data-play-id={play.playId}
          >
            <div className="pb-playcard-keys">
              <div className="pb-playcard-head">
                {renaming === play.playId && onRename ? (
                  <PlaybookNameForm
                    className="pb-name-form"
                    field="play-name"
                    initial={play.name}
                    label="Play name"
                    onCancel={() => setRenaming(undefined)}
                    onSave={async (name) => {
                      await onRename(name);
                      setRenaming(undefined);
                    }}
                    placeholder="Name this play…"
                    taken={[]}
                  />
                ) : (
                  <div className="pb-playcard-title">
                    <Heading className="pb-confirm-title" slot="title">
                      {play.name}
                    </Heading>
                    {onRename ? (
                      <Button
                        aria-label={`Rename ${play.name}`}
                        className="pb-button"
                        data-kind="quiet"
                        onPress={() => {
                          askToType("play-name");
                          setRenaming(play.playId);
                        }}
                      >
                        Rename
                      </Button>
                    ) : null}
                  </div>
                )}
                <span className="pb-card-type">{playKind(play, set)}</span>
              </div>
              <div className="field-wrap pb-playcard-art">
                {document ? (
                  <PlayCardDiagram
                    play={document}
                    presentation={presentation}
                  />
                ) : waiting ? null : (
                  <span className="pb-empty-text">
                    This play could not be read on this device.
                  </span>
                )}
              </div>
              {play.personnelLabel || play.tags.length > 0 || notes ? (
                <div className="pb-playcard-facts">
                  {play.personnelLabel ? (
                    <span>Personnel {play.personnelLabel}</span>
                  ) : null}
                  {play.tags.map((tag) => (
                    <span className="pb-pill" key={tag}>
                      {tag}
                    </span>
                  ))}
                  {notes ? <p className="pb-confirm-text">{notes}</p> : null}
                </div>
              ) : null}
              <div className="pb-playcard-foot">
                <div
                  aria-label="Plays"
                  className="pb-playcard-steps"
                  role="group"
                >
                  <Button
                    aria-label="Previous play"
                    className="pb-tile"
                    isDisabled={first}
                    onPress={() => onStep(-1)}
                  >
                    ‹
                  </Button>
                  <span className="pb-playcard-place">
                    {place.index} of {place.total}
                  </span>
                  <Button
                    aria-label="Next play"
                    className="pb-tile"
                    isDisabled={last}
                    onPress={() => onStep(1)}
                  >
                    ›
                  </Button>
                </div>
                {more}
                <Button
                  className="pb-button pb-playcard-open"
                  data-kind="primary"
                  onPress={onOpen}
                >
                  {current ? "Back to the editor" : "Open in editor"}
                </Button>
              </div>
            </div>
          </Dialog>
        </div>
      </Modal>
    </ModalOverlay>
  );
}
