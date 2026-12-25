/** Google Identity Services, as much of it as Chalk uses. */
interface GoogleIdentity {
  initialize(config: {
    readonly client_id: string;
    readonly callback: (answer: { readonly credential: string }) => void;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      readonly type: "standard";
      readonly size: "large";
      readonly text: "signin_with";
      readonly theme: "outline" | "filled_black";
      readonly width?: number;
    },
  ): void;
}

declare global {
  interface Window {
    google?: { readonly accounts: { readonly id: GoogleIdentity } };
  }
}

const SCRIPT = "https://accounts.google.com/gsi/client";
/** Google draws no button wider than this. */
const MAX_WIDTH = 400;

let loading: Promise<GoogleIdentity> | undefined;
let initialized = false;
let receive: (credential: string) => void = () => undefined;

/** Loads Google's script once. A load that fails can be tried again. */
function load(): Promise<GoogleIdentity> {
  loading ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    const fail = () => {
      script.remove();
      loading = undefined;
      reject(new Error("Google's sign-in script did not load."));
    };
    script.onerror = fail;
    script.onload = () => {
      const google = window.google?.accounts.id;
      if (google) resolve(google);
      else fail();
    };
    document.head.append(script);
  });
  return loading;
}

/**
 * Draws Google's own sign-in button in `parent`, so its branding rules are
 * Google's to keep. The Coach's credential goes to the last `onCredential`
 * given. Rejects when the script cannot load, as it cannot offline.
 */
export async function drawGoogleButton(
  parent: HTMLElement,
  options: {
    readonly clientId: string;
    readonly dark: boolean;
    /** Fill the parent, up to the widest Google allows. */
    readonly fill: boolean;
    readonly onCredential: (credential: string) => void;
    readonly signal: AbortSignal;
  },
): Promise<void> {
  const google = await load();
  if (options.signal.aborted) return;
  receive = options.onCredential;
  // Google keeps one configuration for the page and warns about a second.
  if (!initialized) {
    initialized = true;
    google.initialize({
      client_id: options.clientId,
      callback: ({ credential }) => receive(credential),
    });
  }
  parent.replaceChildren();
  google.renderButton(parent, {
    type: "standard",
    size: "large",
    text: "signin_with",
    theme: options.dark ? "filled_black" : "outline",
    ...(options.fill ? { width: Math.min(MAX_WIDTH, parent.clientWidth) } : {}),
  });
}
