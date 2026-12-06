import { ClerkProvider, useAuth } from "@clerk/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import type { ReactNode } from "react";

import { convexClient } from "./convex-client";

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

export function CloudProviders({ children }: { readonly children: ReactNode }) {
  if (clerkKey && convexClient) {
    return (
      <ClerkProvider publishableKey={clerkKey}>
        <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
          {children}
        </ConvexProviderWithClerk>
      </ClerkProvider>
    );
  }
  return children;
}
