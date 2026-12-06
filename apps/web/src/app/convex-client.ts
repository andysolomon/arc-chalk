import { ConvexReactClient } from "convex/react";

const clerkKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const convexUrl = import.meta.env.VITE_CONVEX_URL;

/** The one Convex client, which Clerk's provider and the cloud service share. */
export const convexClient =
  clerkKey && convexUrl ? new ConvexReactClient(convexUrl) : undefined;
