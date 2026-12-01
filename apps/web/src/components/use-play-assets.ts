import {
  AssetValidationError,
  createStableId,
  sanitizeFilmLabel,
  sanitizeImageCaption,
  validateFilmReferenceUrl,
} from "@chalk/domain";
import { useState, useSyncExternalStore } from "react";

import type { ChalkRuntime } from "../app/editor-runtime";
import { blobsFromNormalized, processImageFile } from "../assets/process-image";

import type { PanelState } from "./use-share-link";

/**
 * The open Play's attached images and Film References, and the edits that
 * change them. Today's "Share & assets" and the new shell's Share panel
 * both draw their forms over these, so an image or a link goes through the
 * same store and the same checks from either.
 */
function useOpenPlay(runtime: ChalkRuntime) {
  return useSyncExternalStore(
    runtime.editorStore.subscribe,
    runtime.editorStore.getSnapshot,
  ).document;
}

/** Attaches an image to the open Play: stripped and stored here, then uploaded. */
export function useAttachImage(runtime: ChalkRuntime) {
  const document = useOpenPlay(runtime);
  const [state, setState] = useState<PanelState>({ phase: "idle" });

  /** Resolves true once the image is on the Play. */
  const attach = (file: File, caption: string): Promise<boolean> => {
    setState({ phase: "working" });
    return processImageFile(file)
      .then(async (image) => {
        const blobs = blobsFromNormalized(image);
        await runtime.putImage({
          hash: image.hash,
          mimeType: image.mimeType,
          width: image.width,
          height: image.height,
          byteLength: image.byteLength,
          blob: blobs.blob,
          thumbnail: blobs.thumbnail,
          createdAtMs: Date.now(),
        });
        const cleaned = sanitizeImageCaption(caption || undefined);
        await runtime.editorStore.applyEdit((document) => ({
          kind: "insert-attachments",
          attachments: [
            {
              index: document.attachments?.length ?? 0,
              item: {
                id: createStableId("attachment"),
                hash: image.hash,
                mimeType: image.mimeType,
                width: image.width,
                height: image.height,
                byteLength: image.byteLength,
                ...(cleaned === undefined ? {} : { caption: cleaned }),
              },
            },
          ],
        }));
        setState({ phase: "done", message: "Image attached on this device." });
        void uploadInBackground(runtime, image, blobs.blob);
        return true;
      })
      .catch((error: unknown) => {
        setState({
          phase: "error",
          message:
            error instanceof AssetValidationError
              ? error.message
              : "Chalk could not attach that image.",
        });
        return false;
      });
  };

  const remove = (attachmentId: string) =>
    void runtime.editorStore.applyEdit((document) =>
      document.attachments?.some(({ id }) => id === attachmentId)
        ? { kind: "remove-attachments", attachmentIds: [attachmentId] }
        : undefined,
    );

  return {
    attachments: document.attachments ?? [],
    state,
    attach,
    remove,
  };
}

/** Adds a Film Reference to the open Play: a public https link Chalk never fetches. */
export function useFilmReferences(runtime: ChalkRuntime) {
  const document = useOpenPlay(runtime);
  const [state, setState] = useState<PanelState>({ phase: "idle" });

  /** Resolves true once the link is on the Play. */
  const add = (url: string, label: string): Promise<boolean> => {
    let href: string;
    let cleaned: string | undefined;
    try {
      href = validateFilmReferenceUrl(url);
      cleaned = sanitizeFilmLabel(label || undefined);
    } catch (error) {
      setState({
        phase: "error",
        message:
          error instanceof AssetValidationError
            ? error.message
            : "That Film Reference is not a public https address.",
      });
      return Promise.resolve(false);
    }
    setState({ phase: "working" });
    return runtime.editorStore
      .applyEdit((document) => ({
        kind: "insert-film-references",
        filmReferences: [
          {
            index: document.filmReferences?.length ?? 0,
            item: {
              id: createStableId("film"),
              url: href,
              ...(cleaned === undefined ? {} : { label: cleaned }),
            },
          },
        ],
      }))
      .then(() => {
        setState({ phase: "done", message: "Film Reference added." });
        return true;
      })
      .catch(() => {
        setState({
          phase: "error",
          message: "Chalk could not add that Film Reference.",
        });
        return false;
      });
  };

  const remove = (filmReferenceId: string) =>
    void runtime.editorStore.applyEdit((document) =>
      document.filmReferences?.some(({ id }) => id === filmReferenceId)
        ? {
            kind: "remove-film-references",
            filmReferenceIds: [filmReferenceId],
          }
        : undefined,
    );

  return {
    filmReferences: document.filmReferences ?? [],
    state,
    add,
    remove,
  };
}

async function uploadInBackground(
  runtime: ChalkRuntime,
  image: {
    hash: string;
    mimeType: "image/jpeg" | "image/png" | "image/webp";
    width: number;
    height: number;
    byteLength: number;
  },
  blob: Blob,
): Promise<void> {
  if (!runtime.shareCloud) return;
  try {
    const decision = await runtime.shareCloud.requestAssetUpload(image);
    if (decision.status === "upload") {
      const response = await fetch(decision.url, {
        method: "PUT",
        headers: { ...decision.headers },
        body: blob,
        referrerPolicy: "no-referrer",
      });
      if (!response.ok) return;
    }
    await runtime.shareCloud.confirmAssetUpload(image);
    await runtime.markImageUploaded(image.hash, Date.now());
  } catch {
    // Local attach already succeeded; cloud upload retries on a later session.
  }
}
