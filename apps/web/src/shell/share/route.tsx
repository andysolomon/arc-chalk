import { lazy, Suspense, type ComponentProps } from "react";

import type NextSharePageModule from "./next-share-page";

// The page loads on its own, after `share/main.tsx` has loaded `app.css`, so
// the kit's stylesheets come after it and win where both style an element.
const LazyNextSharePage = lazy(() => import("./next-share-page"));

/** The page a Share Link opens, redrawn (#280, W-000012). */
export function NextSharePage(
  props: ComponentProps<typeof NextSharePageModule>,
) {
  return (
    <Suspense>
      <LazyNextSharePage {...props} />
    </Suspense>
  );
}
