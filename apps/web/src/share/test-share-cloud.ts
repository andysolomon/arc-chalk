import type { LoadAttachment, OpenShare } from "./share-session";
import { parsePublicationJson } from "./share-location";

/**
 * The Share Link's cloud for the end-to-end specs, on the dev server only:
 * `?cloud=test` sends each call to `/__test-cloud/<call>` as a POST, where a
 * spec answers it with `page.route`, as the editor's test cloud does. A
 * production build never reaches it; see `main.tsx`.
 */
export function createTestShareCloud(): {
  readonly openShare: OpenShare;
  readonly loadAttachment: LoadAttachment;
} {
  const call = async <Result>(name: string, body: unknown) => {
    const response = await fetch(`/__test-cloud/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`Share call failed: ${response.status}`);
    return (await response.json()) as Result;
  };
  return {
    async openShare(input) {
      const result = await call<
        | { outcome: "granted"; publicationJson: string }
        | { outcome: "revoked" | "expired" | "invalid-secret" | "not-found" }
      >("sharesOpen", input);
      return result.outcome === "granted" && "publicationJson" in result
        ? {
            outcome: "granted",
            publication: parsePublicationJson(result.publicationJson),
          }
        : { outcome: result.outcome };
    },
    async loadAttachment(input) {
      try {
        return (await call<{ url: string }>("shareAttachment", input)).url;
      } catch {
        return undefined;
      }
    },
  };
}
