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
import { ClerkIdentityBridge } from "./clerk-session";
import { pickCloud } from "./cloud-connection";
import { createBrowserRuntime } from "./editor-runtime";

// Registered before the data opens so a stale cached shell is caught first.
const lifecycle = createBrowserLifecycle();
const runtime = await createBrowserRuntime();
const cloud = pickCloud(window.location);
const cloudState = cloudAtoms(runtime, cloud);

const spike = spikeFromLocation(window.location);

const rootRoute = createRootRoute({
  ...kitSpikeRoute(),
  ...controlGalleryRoute(window.location),
});
const editorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () =>
    spike === "atom" ? (
      <AtomSpike editorStore={runtime.editorStore} />
    ) : (
      <>
        {cloud.clerk ? (
          <ClerkIdentityBridge
            head={cloud.clerk.head}
            identity={cloud.clerk.identity}
            repository={runtime.repository}
          />
        ) : null}
        <NextShell cloud={cloudState} lifecycle={lifecycle} runtime={runtime} />
      </>
    ),
});

const routeTree = rootRoute.addChildren([editorRoute]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
