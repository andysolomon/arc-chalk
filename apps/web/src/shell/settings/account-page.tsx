import { useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, Form, Input, Label, TextField } from "react-aria-components";

import type { SettingsDialogProps } from "../../components/settings-overlay";
import { Glyph } from "./glyphs";

type Cloud = SettingsDialogProps["cloud"];

/** Today's words, kept as the Account panel writes them. */
const INVITE =
  "Invitation-only. Chalk emails a six-digit code to this device — it does not use a password or a magic link.";
const CODE_LENGTH = 6;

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

/**
 * The six boxes of board 42. One input holds the code, so a pasted code and
 * the phone's one-time-code fill both land; the boxes draw what it holds.
 */
function CodeBoxes({
  value,
  onChange,
  invalid,
}: {
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly invalid: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <TextField
      aria-label="Code"
      autoComplete="one-time-code"
      className="ns-code"
      inputMode="numeric"
      isInvalid={invalid}
      maxLength={CODE_LENGTH}
      onChange={(next) => onChange(next.replace(/\D/g, ""))}
      validationBehavior="aria"
      value={value}
    >
      <Label className="ns-code-label">
        Enter the six-digit code from your email.
      </Label>
      <div className="ns-code-boxes">
        {Array.from({ length: CODE_LENGTH }, (_, index) => {
          // The box the next digit goes in; once all six are in, the last.
          const here =
            focused && index === Math.min(value.length, CODE_LENGTH - 1);
          return (
            <span
              aria-hidden="true"
              className="ns-code-box"
              data-here={here || undefined}
              key={index}
            >
              {value[index] ?? (here ? <i className="ns-code-caret" /> : null)}
            </span>
          );
        })}
        <Input
          className="ns-code-input"
          onBlur={() => setFocused(false)}
          onFocus={() => setFocused(true)}
        />
      </div>
    </TextField>
  );
}

function PasskeyButton({ onPress }: { readonly onPress: () => void }) {
  return (
    <div className="ns-row">
      <Button className="ns-button" onPress={onPress}>
        <Glyph name="passkey" />
        Sign in with a passkey
      </Button>
    </div>
  );
}

/** Signed out: an emailed code, at the email step or the code step, or a passkey. */
function SignIn({ identity }: { readonly identity: Cloud["identity"] }) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [note, setNote] = useState<string>();

  const run = (work: () => Promise<void>, fallback: string) => {
    setWorking(true);
    setProblem(undefined);
    setNote(undefined);
    work()
      .catch((error: unknown) => setProblem(reason(error, fallback)))
      .finally(() => setWorking(false));
  };

  const sendCode = () =>
    run(async () => {
      await identity.sendEmailCode(email);
      setCode("");
      setStep("code");
    }, "Could not send a code.");

  const resendCode = () =>
    run(async () => {
      await identity.sendEmailCode(email);
      setCode("");
      setNote(`Chalk sent a new code to ${email}.`);
    }, "Could not send a code.");

  const verify = () =>
    run(() => identity.verifyEmailCode(code), "That code did not match.");

  const passkey = () =>
    run(() => identity.signInWithPasskey(), "Passkey sign-in failed.");

  if (step === "email") {
    return (
      <>
        <p className="ns-muted">{INVITE}</p>
        <Form
          className="ns-email"
          onSubmit={(event) => {
            event.preventDefault();
            if (email && !working) sendCode();
          }}
        >
          <TextField
            autoComplete="username"
            className="ns-field"
            onChange={setEmail}
            type="email"
            value={email}
          >
            <Label className="ns-field-label">Email</Label>
            <Input className="ns-input" />
          </TextField>
          <Button
            className="ns-button"
            data-kind="primary"
            isDisabled={!email || working}
            type="submit"
          >
            Email me a code
          </Button>
        </Form>
        {problem ? <Problem>{problem}</Problem> : null}
        <hr className="ns-divider" />
        <PasskeyButton onPress={passkey} />
      </>
    );
  }

  return (
    <>
      <Form
        className="ns-code-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (code.length === CODE_LENGTH && !working) verify();
        }}
      >
        <CodeBoxes
          invalid={problem !== undefined}
          onChange={(next) => {
            setCode(next);
            setProblem(undefined);
          }}
          value={code}
        />
        {problem ? <Problem>{problem}</Problem> : null}
        {note ? (
          <p className="ns-muted" role="status">
            {note}
          </p>
        ) : null}
        <Button
          className="ns-button ns-wide"
          data-kind="primary"
          isDisabled={code.length !== CODE_LENGTH || working}
          type="submit"
        >
          Verify code
        </Button>
      </Form>
      <div className="ns-row ns-links">
        <Button
          className="ns-button"
          data-kind="quiet"
          isDisabled={working}
          onPress={resendCode}
        >
          Resend code
        </Button>
        <Button
          className="ns-button"
          data-kind="quiet"
          isDisabled={working}
          onPress={() => {
            setStep("email");
            setCode("");
            setProblem(undefined);
            setNote(undefined);
          }}
        >
          Use a different email
        </Button>
      </div>
      <hr className="ns-divider" />
      <PasskeyButton onPress={passkey} />
    </>
  );
}

/** Signed in: sync, the Conflict Inbox, the passkey and the way out. */
function SignedIn({
  cloud,
  email,
}: {
  readonly cloud: Cloud;
  readonly email?: string;
}) {
  const { identity, snapshot, sync } = cloud;
  const [confirming, setConfirming] = useState(false);
  const [problem, setProblem] = useState<string>();
  return (
    <>
      <p className="ns-text">
        Signed in{email ? ` as ${email}` : ""}. Cloud sync is {snapshot.status}.
      </p>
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
      {identity.hasPasskey() ? (
        <p className="ns-passkey">
          <Glyph name="passkey" />
          <span>A passkey is enrolled on this device.</span>
        </p>
      ) : (
        <div className="ns-row">
          <Button
            className="ns-button"
            onPress={() =>
              void identity
                .enrollPasskey()
                .catch((error: unknown) =>
                  setProblem(reason(error, "Passkey enrollment failed.")),
                )
            }
          >
            <Glyph name="passkey" />
            Add a passkey
          </Button>
        </div>
      )}
      {problem ? <Problem>{problem}</Problem> : null}
      <hr className="ns-divider" />
      {confirming ? (
        <div aria-label="Sign out" className="ns-confirm" role="group">
          <p className="ns-confirm-text">
            Keep this device&apos;s Playbooks, or remove local data?
          </p>
          <div className="ns-row ns-end">
            <Button
              className="ns-button"
              onPress={() => {
                void cloud.onRemoveLocalData().then(() => setConfirming(false));
              }}
            >
              Remove local data
            </Button>
            <Button
              className="ns-button"
              data-kind="primary"
              onPress={() => {
                void cloud.onKeepLocalData().then(() => setConfirming(false));
              }}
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
        ) : identity.configured ? (
          <SignIn identity={identity} />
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
