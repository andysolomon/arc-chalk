import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { NextSharePage } from "../shell/share/route";
import { deviceStorage, shellFromLocation } from "../shell/shell-flag";
import { createShareCloud } from "./convex-share";
import { ShareApp } from "./share-app";
import type { LoadAttachment, OpenShare } from "./share-session";
import { createTestShareCloud } from "./test-share-cloud";
import "../styles/app.css";

const root = document.getElementById("root");
if (!root) throw new Error("Chalk could not find its Share Link root.");

function shareCloud():
  | { readonly openShare: OpenShare; readonly loadAttachment?: LoadAttachment }
  | undefined {
  // The specs' test cloud exists on the dev server only; a production build
  // folds this branch away.
  if (
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get("cloud") === "test"
  ) {
    return createTestShareCloud();
  }
  const convexUrl = import.meta.env.VITE_CONVEX_URL;
  if (!convexUrl) return undefined;
  const cloud = createShareCloud(convexUrl);
  return {
    openShare: (input) => cloud.openShare(input),
    loadAttachment: (input) => cloud.loadAttachment(input),
  };
}

const cloud = shareCloud();
const openShare: OpenShare =
  cloud?.openShare ?? (() => Promise.resolve({ outcome: "not-found" }));
const props = { loadAttachment: cloud?.loadAttachment, openShare };

createRoot(root).render(
  <StrictMode>
    {shellFromLocation(window.location, deviceStorage()) === "next" ? (
      <NextSharePage {...props} />
    ) : (
      <ShareApp {...props} />
    )}
  </StrictMode>,
);
