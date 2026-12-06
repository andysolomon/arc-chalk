import { useAuth, useClerk, useSignIn, useUser } from "@clerk/react";
import type { ChalkLocalRepository } from "@chalk/local-db";
import { rememberCoachId, storedCoachId } from "@chalk/sync";
import { useConvex, useQuery } from "convex/react";
import { useEffect, useRef } from "react";

import type { HeadChannel } from "../services/cloud-service";
import { type BridgedIdentity, signedIn } from "./identity-bridge";

function isSyncHead(value: unknown): value is { readonly cursor: string } {
  return (
    typeof value === "object" &&
    value !== null &&
    "cursor" in value &&
    typeof Reflect.get(value, "cursor") === "string"
  );
}

/**
 * Clerk's React hooks fill in the identity the cloud service already holds,
 * and Convex's head query feeds the service's head watcher. Sync itself
 * starts in `CloudService`; this renders nothing.
 */
export function ClerkIdentityBridge({
  identity,
  head,
  repository,
}: {
  readonly identity: BridgedIdentity;
  readonly head: HeadChannel;
  readonly repository: ChalkLocalRepository;
}) {
  const { isLoaded, isSignedIn } = useAuth();
  const { signOut } = useClerk();
  const { signIn } = useSignIn();
  const { user } = useUser();
  const convex = useConvex();
  const signInRef = useRef(signIn);
  const signOutRef = useRef(signOut);
  const userRef = useRef(user);
  const headValue: unknown = useQuery(
    "sync:head" as never,
    isSignedIn ? {} : "skip",
  );

  useEffect(() => {
    signInRef.current = signIn;
    signOutRef.current = signOut;
    userRef.current = user;
  }, [signIn, signOut, user]);

  useEffect(() => {
    if (isSyncHead(headValue)) head.advance(headValue.cursor);
  }, [head, headValue]);

  useEffect(() => {
    identity.setImpls({
      sendEmailCode: async (email: string) => {
        const current = signInRef.current;
        if (!current) throw new Error("Sign-in is not ready.");
        const result = await current.emailCode.sendCode({
          emailAddress: email,
        });
        if (result.error) {
          throw new Error(result.error.message ?? "Could not send a code.");
        }
      },
      verifyEmailCode: async (code: string) => {
        const current = signInRef.current;
        if (!current) throw new Error("Sign-in is not ready.");
        const verified = await current.emailCode.verifyCode({ code });
        if (verified.error) {
          throw new Error(verified.error.message ?? "That code did not match.");
        }
        const finalized = await current.finalize({
          navigate: () => Promise.resolve(),
        });
        if (finalized.error) {
          throw new Error(
            finalized.error.message ?? "Could not finish sign-in.",
          );
        }
      },
      signInWithPasskey: async () => {
        const current = signInRef.current;
        if (!current) throw new Error("Sign-in is not ready.");
        const result = await current.passkey({ flow: "discoverable" });
        if (result.error) {
          throw new Error(result.error.message ?? "Passkey sign-in failed.");
        }
        const finalized = await current.finalize({
          navigate: () => Promise.resolve(),
        });
        if (finalized.error) {
          throw new Error(
            finalized.error.message ?? "Could not finish sign-in.",
          );
        }
      },
      enrollPasskey: async () => {
        const currentUser = userRef.current;
        if (!currentUser) throw new Error("Sign in before adding a passkey.");
        await currentUser.createPasskey();
      },
      signOut: async () => {
        await signOutRef.current();
      },
    });
  }, [identity]);

  useEffect(() => {
    if (!isLoaded) {
      identity.setSession({ status: "loading" });
      return;
    }
    if (!isSignedIn || !user) {
      identity.setSession({ status: "signed_out" });
      return;
    }

    let cancelled = false;
    identity.setSession({ status: "loading" });
    void (async () => {
      const existingCoachId = await storedCoachId(repository);
      let email =
        user.primaryEmailAddress?.emailAddress ??
        user.emailAddresses[0]?.emailAddress;
      let coachId: string | undefined;
      try {
        const stored = (await convex.mutation(
          "coaches:storeCoach" as never,
          {
            ...(existingCoachId === undefined ? {} : { existingCoachId }),
          } as never,
        )) as { coachId: string; email?: string };
        coachId = stored.coachId;
        email = stored.email ?? email;
      } catch {
        coachId =
          existingCoachId ??
          `coach_${user.id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 32)}`;
      }
      if (cancelled || !coachId) return;
      await rememberCoachId(repository, coachId, Date.now());
      identity.setSession(
        signedIn({
          coachId,
          clerkSubject: user.id,
          ...(email === undefined ? {} : { email }),
        }),
      );
      identity.setPasskey((user.passkeys?.length ?? 0) > 0);
    })().catch(() => {
      if (!cancelled) identity.setSession({ status: "signed_out" });
    });

    return () => {
      cancelled = true;
    };
  }, [convex, identity, isLoaded, isSignedIn, repository, user]);

  return null;
}
