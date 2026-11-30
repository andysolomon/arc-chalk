import type { PlayAttachment, SharePublication } from "@chalk/domain";

import { FieldDiagram } from "../components/field-diagram";
import { PlaybackBar } from "../components/playback-bar";
import {
  useAttachmentUrl,
  useSharePlayback,
  useShareSession,
  type LoadAttachment,
  type OpenShare,
} from "./share-session";

export function ShareApp({
  loadAttachment,
  openShare,
}: {
  readonly loadAttachment?: LoadAttachment;
  readonly openShare: OpenShare;
}) {
  const [state, setIndex] = useShareSession(openShare);

  if (state.phase === "loading") {
    return (
      <main aria-busy="true" className="share-shell">
        <p>Opening the publication…</p>
      </main>
    );
  }
  if (state.phase === "message") {
    return (
      <main className="share-shell" role="alert">
        <p>{state.message}</p>
      </main>
    );
  }

  return (
    <SharePresentation
      key={`${state.publicId}:${state.index}`}
      index={state.index}
      loadAttachment={
        loadAttachment
          ? (hash) =>
              loadAttachment({
                publicId: state.publicId,
                secret: state.secret,
                hash,
              })
          : undefined
      }
      onIndex={setIndex}
      publication={state.publication}
    />
  );
}

function SharePresentation({
  index,
  loadAttachment,
  onIndex,
  publication,
}: {
  readonly index: number;
  readonly loadAttachment?: (hash: string) => Promise<string | undefined>;
  readonly onIndex: (index: number) => void;
  readonly publication: SharePublication;
}) {
  const playback = useSharePlayback({ index, onIndex, publication });
  const { entry } = playback;

  const timeline = playback.playable ? (
    <PlaybackBar
      clock={playback.clock}
      onPlay={playback.toggle}
      onRate={playback.rate}
      onReset={playback.reset}
      onSeek={playback.seek}
      plan={playback.plan}
    />
  ) : null;

  return (
    <div
      aria-label="Share Link"
      className="present-mode share-shell"
      role="region"
    >
      <div className="present-stage">
        <FieldDiagram scene={playback.scene} svgRef={playback.svgRef} />
      </div>
      {timeline}
      <div className="present-bar">
        <div className="present-name">{entry.play.name}</div>
        <div className="present-pos">
          {index + 1} / {publication.entries.length} · {publication.title}
        </div>
        <div className="share-film">
          {(entry.play.attachments ?? []).map((attachment) => (
            <ShareAttachment
              attachment={attachment}
              key={attachment.id}
              load={loadAttachment}
            />
          ))}
          {(entry.play.filmReferences ?? []).map((film) => (
            <a
              href={film.url}
              key={film.id}
              rel="noopener noreferrer nofollow"
              referrerPolicy="no-referrer"
              target="_blank"
            >
              {film.label ?? "Film Reference"}
            </a>
          ))}
        </div>
        <p className="share-warning">
          Anyone with this link can view the publication.
        </p>
      </div>
    </div>
  );
}

function ShareAttachment({
  attachment,
  load,
}: {
  readonly attachment: PlayAttachment;
  readonly load?: (hash: string) => Promise<string | undefined>;
}) {
  const url = useAttachmentUrl(attachment.hash, load);
  return (
    <figure className="share-attachment">
      {url ? (
        <img
          alt={attachment.caption ?? "Attached image"}
          referrerPolicy="no-referrer"
          src={url}
        />
      ) : null}
      <figcaption>{attachment.caption ?? "Attached image"}</figcaption>
    </figure>
  );
}
