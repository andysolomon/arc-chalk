import type { ReactNode } from "react";

import { ClerkWiredSession } from "./clerk-session";
import { clerkIsConfigured } from "./cloud-env";
import { CloudSessionHost, type CloudSession } from "./cloud-session";
import type { ChalkRuntime } from "./editor-runtime";
import { createTestCloud, testCloudAsked } from "./test-cloud";

// The specs' test cloud exists on the dev server only; a production build
// folds this to undefined and drops the module.
const testCloud =
  import.meta.env.DEV && testCloudAsked(window.location)
    ? createTestCloud(window.location)
    : undefined;

export function CloudGate({
  runtime,
  children,
}: {
  readonly runtime: ChalkRuntime;
  readonly children: (session: CloudSession) => ReactNode;
}) {
  if (testCloud) {
    return (
      <CloudSessionHost cloud={testCloud} runtime={runtime}>
        {children}
      </CloudSessionHost>
    );
  }
  if (clerkIsConfigured()) {
    return <ClerkWiredSession runtime={runtime}>{children}</ClerkWiredSession>;
  }
  return <CloudSessionHost runtime={runtime}>{children}</CloudSessionHost>;
}
