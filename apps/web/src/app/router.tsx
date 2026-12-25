import {
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import { controlGalleryRoute } from "../shell/gallery/route";
import NextShell from "../shell/next-shell";
import { kitSpikeRoute } from "../spikes/kit/route";
import { spikeFromLocation } from "../spikes/spike-flag";
import { AtomSpike } from "../spikes/spike-route";
import { cloudAtoms } from "../state/cloud-atoms";
import { createBrowserLifecycle } from "./browser-lifecycle";
import { pickCloud } from "./cloud-connection";
import { createBrowserRuntime } from "./editor-runtime";

// Registered before the data opens so a stale cached shell is caught first.
const lifecycle = createBrowserLifecycle();
const runtime = await createBrowserRuntime();
const cloud = pickCloud(window.location, runtime.repository);
const cloudState = cloudAtoms(runtime, cloud);

const spike = spikeFromLocation(window.location);

const spikeOverride = {
  ...kitSpikeRoute(),
  ...controlGalleryRoute(window.location),
};

// The shell draws at every address: it reads the screen and the Play from
// the address itself, so the routes under it draw nothing.
const rootRoute = createRootRoute(
  spikeOverride.component
    ? spikeOverride
    : {
        component: () =>
          spike === "atom" ? (
            <AtomSpike editorStore={runtime.editorStore} />
          ) : (
            <NextShell
              cloud={cloudState}
              lifecycle={lifecycle}
              runtime={runtime}
            />
          ),
      },
);
const editorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () => null,
});
const catchAllRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/$",
  component: () => null,
});

const routeTree = rootRoute.addChildren([editorRoute, catchAllRoute]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
