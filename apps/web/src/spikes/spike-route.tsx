import type { EditorStore } from "@chalk/editor";
import { lazy, Suspense } from "react";

// Each spike loads on its own, so today's shell never downloads it.
const LazyAtomSpike = lazy(() => import("./atom/atom-spike"));

export function AtomSpike({ editorStore }: { editorStore: EditorStore }) {
  return (
    <Suspense>
      <LazyAtomSpike editorStore={editorStore} />
    </Suspense>
  );
}
