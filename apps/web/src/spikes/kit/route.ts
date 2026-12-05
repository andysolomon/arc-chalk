/**
 * The headless kit spike (#282) shows when the URL has `spike=kit`. The root
 * route renders the spike in place of the editor, and the spike's code loads
 * only then.
 */
import { createElement, lazy, Suspense } from "react";

const KitSpike = lazy(() => import("./kit-spike"));

function KitSpikeRoot() {
  return createElement(Suspense, { fallback: null }, createElement(KitSpike));
}

export function kitSpikeRoute(): { component?: typeof KitSpikeRoot } {
  const query = new URLSearchParams(window.location.search);
  return query.get("spike") === "kit" ? { component: KitSpikeRoot } : {};
}
