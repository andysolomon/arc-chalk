import type { FilmReference, PlayAttachment } from "@chalk/domain";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Heading,
  Popover,
} from "react-aria-components";

import { FieldDiagram } from "../../components/field-diagram";
import {
  useAttachmentUrl,
  useSharePlayback,
  useShareSession,
  type LoadAttachment,
  type OpenShare,
  type ShareStop,
} from "../../share/share-session";
import { ShareIcon, ShareLogo, type ShareIconName } from "./share-icons";
import {
  Clock,
  PlayTile,
  ResetTile,
  Scrubber,
  SpeedStep,
  Speeds,
} from "./share-timeline";
import "../kit/tokens.css";
import "../kit/controls.css";
import "./share-page.css";

const LINK_NOTE = "Anyone with this link can view the publication.";

/**
 * The page a Share Link opens, redrawn to boards 38, 39 and 40 of the Paper
 * kit (#280, W-000012). It is Present without the way back: the field, the
 * timeline, and the Play's attachments. Nothing on it writes.
 */
export default function NextSharePage({
  loadAttachment,
  openShare,
}: {
  readonly loadAttachment?: LoadAttachment;
  readonly openShare: OpenShare;
}) {
  const [state, setIndex] = useShareSession(openShare);
  useDarkField();

  if (state.phase === "loading") {
    return (
      <main aria-busy="true" className="share-next">
        <Stage>
          <div className="share-next-message">
            <span aria-hidden="true" className="share-next-spinner" />
            <p className="share-next-opening">Opening the publication…</p>
          </div>
        </Stage>
      </main>
    );
  }
  if (state.phase === "message") {
    const look = STOP_LOOK[state.stop];
    return (
      <main className="share-next">
        <Stage>
          <div className="share-next-message" role="alert">
            <span className="share-next-badge" data-tone={look.tone}>
              <ShareIcon className="share-next-badge-icon" name={look.icon} />
            </span>
            <p>{state.message}</p>
          </div>
        </Stage>
      </main>
    );
  }

  const { publicId, secret } = state;
  return (
    <SharedPlay
      key={`${publicId}:${state.index}`}
      index={state.index}
      loadAttachment={
        loadAttachment
          ? (hash) => loadAttachment({ publicId, secret, hash })
          : undefined
      }
      onIndex={setIndex}
      publication={state.publication}
    />
  );
}

const STOP_LOOK: Record<
  ShareStop,
  { readonly icon: ShareIconName; readonly tone: "plain" | "error" }
> = {
  revoked: { icon: "link", tone: "error" },
  expired: { icon: "clock", tone: "plain" },
  "not-valid": { icon: "warning", tone: "error" },
  "missing-secret": { icon: "link", tone: "plain" },
};

/** The field and its ground draw dark, as the boards do. */
function useDarkField() {
  useEffect(() => {
    const root = document.documentElement;
    const before = root.getAttribute("data-theme");
    root.setAttribute("data-theme", "dark");
    return () => {
      if (before === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", before);
    };
  }, []);
}

const PHONE = "(max-width: 667px)";

function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(PHONE);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(PHONE).matches,
  );
}

/** Where the field sits: a card on the desk. */
function Stage({
  children,
  note,
}: {
  readonly children: ReactNode;
  readonly note?: ReactNode;
}) {
  return (
    <div className="share-next-stage">
      <div className="field-wrap share-next-card">
        {children}
        {note}
      </div>
    </div>
  );
}

function SharedPlay({
  index,
  loadAttachment,
  onIndex,
  publication,
}: {
  readonly index: number;
  readonly loadAttachment?: (hash: string) => Promise<string | undefined>;
  readonly onIndex: (index: number) => void;
  readonly publication: Parameters<typeof useSharePlayback>[0]["publication"];
}) {
  const phone = usePhone();
  const playback = useSharePlayback({ index, onIndex, publication });
  const { entry } = playback;
  const attachments = entry.play.attachments ?? [];
  const films = entry.play.filmReferences ?? [];
  const hasAssets = attachments.length > 0 || films.length > 0;
  const timeline = {
    clock: playback.clock,
    plan: playback.plan,
    onPlay: playback.toggle,
    onRate: playback.rate,
    onReset: playback.reset,
    onSeek: playback.seek,
  };

  const name = (
    <div className="share-next-name">
      <span className="share-next-title">{entry.play.name}</span>
      <span className="share-next-position">
        {index + 1} / {publication.entries.length} · {publication.title}
      </span>
    </div>
  );
  const assets = (
    <>
      {attachments.map((attachment) => (
        <AttachedImage
          attachment={attachment}
          key={attachment.id}
          load={loadAttachment}
        />
      ))}
      {films.map((film) => (
        <FilmLink film={film} key={film.id} />
      ))}
    </>
  );
  const field = (
    <FieldDiagram scene={playback.scene} svgRef={playback.svgRef} />
  );

  if (phone) {
    return (
      <main aria-label="Share Link" className="share-next" data-layout="phone">
        <header className="share-next-head">
          <ShareLogo />
          {name}
        </header>
        <Stage>{field}</Stage>
        {playback.playable ? (
          <div className="share-next-bar">
            <PlayTile {...timeline} />
            <Scrubber {...timeline} />
            <Clock {...timeline} />
            <SpeedStep {...timeline} />
          </div>
        ) : null}
        {hasAssets ? (
          <div className="share-next-bar share-next-assets">{assets}</div>
        ) : null}
        <p className="share-next-note-row">{LINK_NOTE}</p>
      </main>
    );
  }

  return (
    <main aria-label="Share Link" className="share-next" data-layout="wide">
      <Stage
        note={
          <p className="share-next-note">
            <ShareIcon className="share-next-note-icon" name="link" />
            {LINK_NOTE}
          </p>
        }
      >
        {field}
      </Stage>
      <div className="share-next-bar">
        <div className="share-next-lead">
          <ShareLogo />
          {name}
        </div>
        {playback.playable ? (
          <>
            <span aria-hidden="true" className="share-next-divider" />
            <PlayTile {...timeline} />
            <Scrubber {...timeline} />
            <Clock {...timeline} />
            <Speeds {...timeline} />
            <ResetTile {...timeline} />
          </>
        ) : (
          <span className="share-next-spacer" />
        )}
        {hasAssets ? (
          <>
            <span aria-hidden="true" className="share-next-divider" />
            {assets}
          </>
        ) : null}
      </div>
    </main>
  );
}

/** An attached image: its button opens the picture over the page. */
function AttachedImage({
  attachment,
  load,
}: {
  readonly attachment: PlayAttachment;
  readonly load?: (hash: string) => Promise<string | undefined>;
}) {
  const url = useAttachmentUrl(attachment.hash, load);
  const label = attachment.caption ?? "Attached image";
  return (
    <DialogTrigger>
      <Button className="share-next-button">
        <ShareIcon name="image" />
        <span className="share-next-button-label">{label}</span>
      </Button>
      <Popover className="share-next-popover" placement="top end">
        <Dialog className="share-next-dialog">
          {url ? (
            <img alt={label} referrerPolicy="no-referrer" src={url} />
          ) : null}
          <Heading className="share-next-caption" slot="title">
            {label}
          </Heading>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

function FilmLink({ film }: { readonly film: FilmReference }) {
  return (
    <a
      className="share-next-button"
      href={film.url}
      referrerPolicy="no-referrer"
      rel="noopener noreferrer nofollow"
      target="_blank"
    >
      <ShareIcon name="film" />
      <span className="share-next-button-label">
        {film.label ?? "Film Reference"}
      </span>
    </a>
  );
}
