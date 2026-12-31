/**
 * Chalk's own Coach identifier. The cloud maps a sign-in to it, and nothing
 * about the sign-in reaches a domain document.
 */
export type CoachId = string;

export interface CoachIdentity {
  readonly coachId: CoachId;
  readonly email?: string;
}

export type AuthSession =
  | { readonly status: "loading" }
  | { readonly status: "signed_out" }
  | { readonly status: "signed_in"; readonly identity: CoachIdentity }
  | { readonly status: "unavailable" };
