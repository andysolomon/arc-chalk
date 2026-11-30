import {
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import { ChalkApp } from "../components/chalk-app";
import { controlGalleryRoute } from "../shell/gallery/route";
import { deviceStorage, shellFromLocation } from "../shell/shell-flag";
import { NextShell } from "../shell/shell-route";
import { kitSpikeRoute } from "../spikes/kit/route";
import { spikeFromLocation } from "../spikes/spike-flag";
import { AtomSpike } from "../spikes/spike-route";
import { createBrowserLifecycle } from "./browser-lifecycle";
import { CloudGate } from "./cloud-gate";
import { createBrowserRuntime } from "./editor-runtime";

// Registered before the data opens so a stale cached shell is caught first.
const lifecycle = createBrowserLifecycle();
const runtime = await createBrowserRuntime();

const spike = spikeFromLocation(window.location);
const shell = shellFromLocation(window.location, deviceStorage());

const rootRoute = createRootRoute({
  ...kitSpikeRoute(),
  ...controlGalleryRoute(shell, window.location),
});
const editorRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: () =>
    spike === "atom" ? (
      <AtomSpike editorStore={runtime.editorStore} />
    ) : (
      <CloudGate runtime={runtime}>
        {(session) =>
          shell === "next" ? (
            <NextShell
              identity={session.identity}
              lifecycle={lifecycle}
              runtime={runtime}
              sync={session.sync}
            />
          ) : (
            <ChalkApp
              identity={session.identity}
              lifecycle={lifecycle}
              runtime={runtime}
              sync={session.sync}
            />
          )
        }
      </CloudGate>
    ),
});

const routeTree = rootRoute.addChildren([editorRoute]);

export const router = createRouter({ routeTree });

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
