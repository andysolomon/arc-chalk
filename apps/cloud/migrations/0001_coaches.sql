-- One row per Coach: the Clerk identity that signs in and the Coach id his
-- cloud copy is filed under. `token_identifier` is "<issuer>|<subject>", the
-- value Convex kept, so rows copied from Convex keep their meaning.
CREATE TABLE coaches (
  coach_id TEXT PRIMARY KEY,
  token_identifier TEXT NOT NULL UNIQUE,
  clerk_subject TEXT NOT NULL,
  email TEXT,
  created_at_ms INTEGER NOT NULL,
  last_seen_at_ms INTEGER NOT NULL
);
