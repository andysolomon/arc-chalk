import { lazy, Suspense, type ComponentProps } from "react";

import type NextShellModule from "./next-shell";

// The new shell loads on its own, so today's shell never downloads Effect.
const LazyNextShell = lazy(() => import("./next-shell"));

export function NextShell(props: ComponentProps<typeof NextShellModule>) {
  return (
    <Suspense>
      <LazyNextShell {...props} />
    </Suspense>
  );
}
