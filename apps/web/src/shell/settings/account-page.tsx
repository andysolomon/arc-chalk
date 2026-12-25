import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Button } from "react-aria-components";

import { keepsAnotherAccount } from "../../app/device-accounts";
import { drawGoogleButton } from "../../app/google-identity";
import { resolveTheme, useThemePreference } from "../../app/theme";
import type { SettingsDialogProps } from "../../components/settings-overlay";
import { Glyph } from "./glyphs";

type Cloud = SettingsDialogProps["cloud"];

/** One titled card of the Account page: "Cloud sync" and "Backup". */
export function SettingsCard({
  title,
  hint,
  children,
}: {
  readonly title: string;
  readonly hint: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={title} className="ns-card">
      <div className="ns-card-head">
        <h3 className="ns-card-title">{title}</h3>
        <p className="ns-card-hint">{hint}</p>
      </div>
      {children}
    </section>
  );
}

function Problem({ children }: { readonly children: ReactNode }) {
  return (
    <p className="ns-problem" role="alert">
      <Glyph name="warning" />
      <span>{children}</span>
    </p>
  );
}

function reason(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Google's sign-in button, or why it is not there. */
function GoogleButton({
  clientId,
  fill,
  onCredential,
}: {
  readonly clientId: string;
  readonly fill: boolean;
  readonly onCredential: (credential: string) => void;
}) {
  const place = useRef<HTMLDivElement>(null);
  const receive = useRef(onCredential);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [theme] = useThemePreference();
  const dark = resolveTheme(theme) === "dark";

  useEffect(() => {
    receive.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!place.current) return;
    const stop = new AbortController();
    void drawGoogleButton(place.current, {
      clientId,
      dark,
      fill,
      onCredential: (credential) => receive.current(credential),
      signal: stop.signal,
    }).catch(() => {
      if (!stop.signal.aborted) setFailed(true);
    });
    return () => stop.abort();
  }, [attempt, clientId, dark, fill]);

  // The button's place shows again first, because its width is measured.
  const again = () => {
    setFailed(false);
    setAttempt((count) => count + 1);
  };

  // Google draws the button at one width, so a phone turned on its side needs
  // another.
  useEffect(() => {
    if (!fill) return;
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, [fill]);

  // Back online, the button comes without a press of "Try again".
  useEffect(() => {
    if (!failed) return;
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [failed]);

  return (
    <>
      <div className="ns-google" hidden={failed} ref={place} />
      {failed ? (
        <>
          <Problem>
            Google&apos;s sign-in button did not load. Check this device&apos;s
            connection, then try again.
          </Problem>
          <div className="ns-row">
            <Button className="ns-button" onPress={again}>
              Try again
            </Button>
          </div>
        </>
      ) : null}
    </>
  );
}

/** Signed out: Google's button, and what came of the last press. */
function SignIn({
  clientId,
  identity,
  phone,
}: {
  readonly clientId: string;
  readonly identity: Cloud["identity"];
  readonly phone: boolean;
}) {
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const signIn = (credential: string) => {
    setWorking(true);
    setProblem(undefined);
    identity
      .signInWithGoogle(credential)
      .catch((error: unknown) =>
        setProblem(reason(error, "Chalk could not sign you in. Try again.")),
      )
      .finally(() => setWorking(false));
  };
  return (
    <>
      <p className="ns-muted">
        Chalk signs you in with your Google account. It keeps your name and
        email address. It never sees your password.
      </p>
      <GoogleButton clientId={clientId} fill={phone} onCredential={signIn} />
      {working ? (
        <p className="ns-muted" role="status">
          Signing in…
        </p>
      ) : null}
      {problem ? <Problem>{problem}</Problem> : null}
    </>
  );
}

/** Signed in: sync, the Conflict Inbox and the way out. */
function SignedIn({
  cloud,
  email,
}: {
  readonly cloud: Cloud;
  readonly email?: string;
}) {
  const { snapshot, sync } = cloud;
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<string>();
  // Signed out, this whole view is gone, so only a refusal has more to do.
  const signOut = (leave: () => Promise<void>) => {
    setProblem(undefined);
    leave().catch((error: unknown) =>
      setProblem(
        reason(error, "Chalk could not sign this device out. Try again."),
      ),
    );
  };
  return (
    <>
      <p className="ns-text">
        Signed in{email ? ` as ${email}` : ""}. Cloud sync is {snapshot.status}.
      </p>
      {keepsAnotherAccount() ? (
        <p className="ns-muted">
          This device also keeps the Playbooks of another account. Sign in to
          that account to open them.
        </p>
      ) : null}
      <div className="ns-row">
        <Button className="ns-button" onPress={() => void sync?.syncNow()}>
          Sync now
        </Button>
        <Button
          className="ns-button"
          isDisabled={snapshot.conflictCount === 0}
          onPress={cloud.onOpenConflicts}
        >
          Conflict Inbox
          {snapshot.conflictCount > 0 ? ` (${snapshot.conflictCount})` : ""}
        </Button>
      </div>
      <hr className="ns-divider" />
      {confirming ? (
        <div aria-label="Sign out" className="ns-confirm" role="group">
          <p className="ns-confirm-text">
            Keep this device&apos;s Playbooks, or remove local data?
          </p>
          <div className="ns-row ns-end">
            <Button
              className="ns-button"
              onPress={() => signOut(cloud.onRemoveLocalData)}
            >
              Remove local data
            </Button>
            <Button
              className="ns-button"
              data-kind="primary"
              onPress={() => signOut(cloud.onKeepLocalData)}
            >
              Keep local data
            </Button>
          </div>
        </div>
      ) : (
        <div className="ns-row">
          <Button
            className="ns-button"
            data-kind="danger"
            onPress={() => setConfirming(true)}
          >
            Sign out
          </Button>
        </div>
      )}
      {problem ? <Problem>{problem}</Problem> : null}
    </>
  );
}

/**
 * The Account page of Settings (boards 41 to 43): "Cloud sync" over
 * "Backup". Chalk opens straight into the editor, so this is where a Coach
 * signs in.
 */
export function AccountPage({
  cloud,
  backup,
  phone,
}: {
  readonly cloud: Cloud;
  readonly backup: ReactNode;
  readonly phone: boolean;
}) {
  const { identity } = cloud;
  const session = useSyncExternalStore(
    (listener) => identity.subscribe(listener),
    () => identity.getSession(),
  );
  const [backupOpen, setBackupOpen] = useState(false);
  const signedIn = session.status === "signed_in";
  return (
    <>
      <SettingsCard
        hint="Sign in to keep your playbooks in sync across devices."
        title="Cloud sync"
      >
        {signedIn ? (
          <SignedIn
            cloud={cloud}
            {...(session.identity.email
              ? { email: session.identity.email }
              : {})}
          />
        ) : session.status === "loading" ? (
          <p className="ns-muted" role="status">
            Checking whether this device is signed in…
          </p>
        ) : identity.googleClientId ? (
          <SignIn
            clientId={identity.googleClientId}
            identity={identity}
            phone={phone}
          />
        ) : (
          <p className="ns-unconfigured">
            <span className="ns-unconfigured-mark">
              <Glyph name="cloud" />
            </span>
            <span>
              Cloud sign-in is not configured. Editing on this device still
              works.
            </span>
          </p>
        )}
      </SettingsCard>
      <SettingsCard
        hint="A file of every Playbook on this device."
        title="Backup"
      >
        <div className="ns-row">
          <Button
            aria-expanded={backupOpen}
            className="ns-button"
            onPress={() => setBackupOpen((open) => !open)}
          >
            <Glyph name="download" />
            Back up Playbooks…
          </Button>
        </div>
        {backupOpen ? <div className="ns-backup">{backup}</div> : null}
      </SettingsCard>
      {phone && !signedIn ? (
        <p className="ns-footnote">
          <Glyph name="about" />
          <span>Your Playbooks stay on this device until you sign in.</span>
        </p>
      ) : null}
    </>
  );
}
