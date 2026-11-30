import { lazy, Suspense, type ComponentProps } from "react";

import type NextSharePageModule from "./next-share-page";

// The redrawn page loads on its own, so today's Share Link page never
// downloads the new shell's controls.
const LazyNextSharePage = lazy(() => import("./next-share-page"));

/** The page a Share Link opens, redrawn (#280, W-000012), behind `?shell=next`. */
export function NextSharePage(
  props: ComponentProps<typeof NextSharePageModule>,
) {
  return (
    <Suspense>
      <LazyNextSharePage {...props} />
    </Suspense>
  );
}
