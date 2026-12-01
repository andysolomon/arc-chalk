import { useState } from "react";

import type { ChalkRuntime } from "../app/editor-runtime";

import { keepInViewport } from "./keep-in-viewport";
import { useAttachImage, useFilmReferences } from "./use-play-assets";
import { useShareLink, type PanelState } from "./use-share-link";

export function PlaySharePanel({ runtime }: { runtime: ChalkRuntime }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="backup-section">
      <button
        aria-expanded={open}
        className="menu-entry"
        onClick={() => setOpen((shown) => !shown)}
        type="button"
      >
        Share & assets
      </button>
      <div
        className="backup-panel share-assets-panel"
        hidden={!open}
        ref={keepInViewport}
      >
        <AttachImageForm runtime={runtime} />
        <FilmReferenceForm runtime={runtime} />
        <ShareLinkForm runtime={runtime} />
      </div>
    </div>
  );
}

function AttachImageForm({ runtime }: { runtime: ChalkRuntime }) {
  const { attachments, state, attach, remove } = useAttachImage(runtime);
  const [caption, setCaption] = useState("");

  return (
    <section className="share-assets-block">
      <h3>Attach image</h3>
      <p className="version-empty">
        JPEG, PNG, WebP, or HEIC. Camera metadata is stripped on this device
        before anything is stored.
      </p>
      <label className="backup-field">
        <span>Caption</span>
        <input
          aria-label="Image caption"
          maxLength={120}
          onChange={(event) => setCaption(event.target.value)}
          value={caption}
        />
      </label>
      <label className="backup-field">
        <span>Image file</span>
        <input
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
          aria-label="Attach image"
          disabled={state.phase === "working"}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              void attach(file, caption).then((done) => {
                if (done) setCaption("");
              });
            }
            event.target.value = "";
          }}
          type="file"
        />
      </label>
      <ul className="share-asset-list">
        {attachments.map((attachment) => (
          <li key={attachment.id}>
            <span>{attachment.caption ?? "Attached image"}</span>
            <button onClick={() => remove(attachment.id)} type="button">
              Remove
            </button>
          </li>
        ))}
      </ul>
      <StatusLine state={state} />
    </section>
  );
}

function FilmReferenceForm({ runtime }: { runtime: ChalkRuntime }) {
  const { filmReferences, state, add, remove } = useFilmReferences(runtime);
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState("");

  return (
    <section className="share-assets-block">
      <h3>Film Reference</h3>
      <p className="version-empty">
        An https link to film Chalk does not host, proxy, or cache.
      </p>
      <label className="backup-field">
        <span>Address</span>
        <input
          aria-label="Film Reference address"
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://"
          type="url"
          value={url}
        />
      </label>
      <label className="backup-field">
        <span>Label</span>
        <input
          aria-label="Film Reference label"
          maxLength={80}
          onChange={(event) => setLabel(event.target.value)}
          value={label}
        />
      </label>
      <button
        disabled={url.length === 0}
        onClick={() =>
          void add(url, label).then((done) => {
            if (!done) return;
            setUrl("");
            setLabel("");
          })
        }
        type="button"
      >
        Add Film Reference
      </button>
      <ul className="share-asset-list">
        {filmReferences.map((film) => (
          <li key={film.id}>
            <a
              href={film.url}
              rel="noopener noreferrer nofollow"
              referrerPolicy="no-referrer"
              target="_blank"
            >
              {film.label ?? film.url}
            </a>
            <button onClick={() => remove(film.id)} type="button">
              Remove
            </button>
          </li>
        ))}
      </ul>
      <StatusLine state={state} />
    </section>
  );
}

export function ShareLinkForm({ runtime }: { runtime: ChalkRuntime }) {
  const { copiedUrl, publicId, state, publish, republish, revoke } =
    useShareLink(runtime);
  return (
    <section className="share-assets-block">
      <h3>Share Link</h3>
      <p className="version-empty">
        Publishes a sanitized snapshot: notes, assignments, and Playbook
        ownership stay private. The secret after # never leaves this browser
        except to Convex over TLS.
      </p>
      <button
        aria-describedby={
          runtime.shareCloud ? undefined : "share-link-needs-account"
        }
        disabled={!runtime.shareCloud || state.phase === "working"}
        onClick={publish}
        type="button"
      >
        Create Share Link
      </button>
      {runtime.shareCloud ? null : (
        // Said before the click, not after it: without an account there is
        // nothing to publish to (issue #167).
        <p className="version-empty" id="share-link-needs-account">
          Sharing needs an account. Images and Film References still stay on
          this device.
        </p>
      )}
      {copiedUrl ? (
        <label className="backup-field">
          <span>Address</span>
          <input aria-label="Share Link address" readOnly value={copiedUrl} />
        </label>
      ) : null}
      <div className="share-link-actions">
        <button
          disabled={!publicId || state.phase === "working"}
          onClick={republish}
          type="button"
        >
          Update shared version
        </button>
        <button
          disabled={!publicId || state.phase === "working"}
          onClick={revoke}
          type="button"
        >
          Revoke
        </button>
      </div>
      <StatusLine state={state} />
    </section>
  );
}

function StatusLine({ state }: { readonly state: PanelState }) {
  if (state.phase !== "done" && state.phase !== "error") return null;
  return (
    <p className={`backup-status ${state.phase}`} role="status">
      {state.message}
    </p>
  );
}
