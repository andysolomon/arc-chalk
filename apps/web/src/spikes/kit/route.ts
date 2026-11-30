/**
 * The headless kit spike (#282) shows when the URL has `shell=next` and
 * `spike=kit`. Only the query string is read. The real flag, which a device
 * remembers, is story #283. The root route renders the spike in place of
 * the editor, and the spike's code loads only then.
 */
import { createElement, lazy, Suspense } from "react";

const KitSpike = lazy(() => import("./kit-spike"));

function KitSpikeRoot() {
  return createElement(Suspense, { fallback: null }, createElement(KitSpike));
}

export function kitSpikeRoute(): { component?: typeof KitSpikeRoot } {
  const query = new URLSearchParams(window.location.search);
  return query.get("shell") === "next" && query.get("spike") === "kit"
    ? { component: KitSpikeRoot }
    : {};
}
