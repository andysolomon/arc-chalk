import {
  canonicalStringify,
  createSharePublication,
  createStableId,
  generateShareSecret,
  shareLinkUrl,
} from "@chalk/domain";
import { useState, useSyncExternalStore } from "react";

import type { ChalkRuntime } from "../app/editor-runtime";

export type PanelState =
  | { readonly phase: "idle" }
  | { readonly phase: "working" }
  | { readonly phase: "done"; readonly message: string }
  | { readonly phase: "error"; readonly message: string };

/**
 * The Share Link's work, apart from how it is drawn: today's form and the
 * new shell's Share panel (W-000016) make, update, copy and revoke the same
 * link.
 */
export function useShareLink(runtime: ChalkRuntime) {
  const snapshot = useSyncExternalStore(
    runtime.editorStore.subscribe,
    runtime.editorStore.getSnapshot,
  );
  const [copiedUrl, setCopiedUrl] = useState<string>();
  const [publicId, setPublicId] = useState<string>();
  const [state, setState] = useState<PanelState>({ phase: "idle" });

  const publicationJson = () => {
    const revisionId = snapshot.versions[0]?.id ?? createStableId("revision");
    return canonicalStringify(
      createSharePublication({
        id: createStableId("publication"),
        title: snapshot.document.name,
        publishedAtMs: Date.now(),
        entries: [
          {
            id: createStableId("publication_entry"),
            playRevisionId: revisionId,
            play: snapshot.document,
          },
        ],
        presentation: {
          fieldStyle: "lines",
          playback: true,
          downloads: [],
        },
      }),
    );
  };

  const publish = () => {
    if (!runtime.shareCloud) return;
    setState({ phase: "working" });
    const secret = generateShareSecret();
    void runtime.shareCloud
      .createShare({ publicationJson: publicationJson(), secret })
      .then(
        async (created) => {
          const url = shareLinkUrl(
            window.location.origin,
            created.publicId,
            secret,
          );
          setPublicId(created.publicId);
          setCopiedUrl(url);
          // The link exists whether or not the clipboard takes it; a refused
          // copy is not a refused share (issue #167).
          const copied = await navigator.clipboard.writeText(url).then(
            () => true,
            () => false,
          );
          setState({
            phase: "done",
            message: copied
              ? "Share Link copied. Anyone with the complete address can view this publication."
              : "Share Link made. Copy the address below; anyone with all of it can view this publication.",
          });
        },
        () =>
          setState({
            phase: "error",
            message: "Chalk could not create the Share Link. Try again.",
          }),
      );
  };

  const republish = () => {
    if (!runtime.shareCloud || !publicId) return;
    setState({ phase: "working" });
    void runtime.shareCloud
      .republishShare({
        publicId,
        publicationJson: publicationJson(),
      })
      .then(() =>
        setState({
          phase: "done",
          message: "Shared version updated. The address did not change.",
        }),
      )
      .catch(() =>
        setState({
          phase: "error",
          message: "Chalk could not update the shared version.",
        }),
      );
  };

  const revoke = () => {
    if (!runtime.shareCloud || !publicId) return;
    setState({ phase: "working" });
    void runtime.shareCloud
      .revokeShare(publicId)
      .then(() => {
        setCopiedUrl(undefined);
        setState({
          phase: "done",
          message: "This Share Link no longer opens the publication.",
        });
      })
      .catch(() =>
        setState({
          phase: "error",
          message: "Chalk could not revoke this Share Link.",
        }),
      );
  };

  const copy = () => {
    if (!copiedUrl) return;
    void navigator.clipboard.writeText(copiedUrl).then(
      () =>
        setState({
          phase: "done",
          message:
            "Share Link copied. Anyone with the complete address can view this publication.",
        }),
      () =>
        setState({
          phase: "error",
          message:
            "Share Link made. Copy the address below; anyone with all of it can view this publication.",
        }),
    );
  };

  return {
    available: runtime.shareCloud !== undefined,
    copiedUrl,
    publicId,
    state,
    publish,
    republish,
    revoke,
    copy,
  };
}
