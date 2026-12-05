/**
 * The control gallery (#280, W-000010) opens with `gallery=controls` in the
 * query string. The root route draws it in
 * place of the editor, and its code loads only then.
 */
import { createElement, lazy, Suspense } from "react";

const ControlGallery = lazy(() => import("./control-gallery"));

function ControlGalleryRoot() {
  return createElement(
    Suspense,
    { fallback: null },
    createElement(ControlGallery),
  );
}

export function controlGalleryRoute(location: Pick<Location, "search">): {
  component?: typeof ControlGalleryRoot;
} {
  const asked = new URLSearchParams(location.search).get("gallery");
  return asked === "controls" ? { component: ControlGalleryRoot } : {};
}
