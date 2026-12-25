/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Where Share Links live, until they move to the Worker (ADR 0099). */
  readonly VITE_CONVEX_URL?: string;
  /** The OAuth client Google's sign-in button is made for. Without it Chalk has no cloud. */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** The build's version, from the release that built it; "" in a dev build. */
declare const __CHALK_VERSION__: string;
