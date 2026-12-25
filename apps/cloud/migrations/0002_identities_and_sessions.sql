-- A Coach, the ways he proves who he is, and the devices he is signed in on
-- become three tables. A second way to sign in is then a row in
-- `identities`, and nothing else changes.
--
-- `coaches` loses the Clerk columns. Any row it held keeps its Coach id, and
-- its Clerk subject becomes an identity.
CREATE TABLE coaches_next (
  coach_id TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  created_at_ms INTEGER NOT NULL,
  last_seen_at_ms INTEGER NOT NULL
);

INSERT INTO coaches_next (coach_id, email, name, created_at_ms, last_seen_at_ms)
SELECT coach_id, email, NULL, created_at_ms, last_seen_at_ms FROM coaches;

-- One row per way a Coach signs in: Google's subject for his account. The
-- key is the provider and its subject, never an email, so two accounts that
-- share an email stay two Coaches.
CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  coach_id TEXT NOT NULL REFERENCES coaches_next (coach_id),
  email TEXT,
  email_verified INTEGER NOT NULL,
  created_at_ms INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);

CREATE INDEX identities_by_coach ON identities (coach_id);

INSERT INTO identities (provider, subject, coach_id, email, email_verified, created_at_ms)
SELECT 'clerk', clerk_subject, coach_id, email, 0, created_at_ms FROM coaches;

DROP TABLE coaches;

ALTER TABLE coaches_next RENAME TO coaches;

-- One row per signed-in device. `id_hash` is the SHA-256 of the value in the
-- device's cookie, so a copy of this table signs no one in.
CREATE TABLE sessions (
  id_hash TEXT PRIMARY KEY,
  coach_id TEXT NOT NULL REFERENCES coaches (coach_id),
  created_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  last_seen_at_ms INTEGER NOT NULL,
  user_agent TEXT
);

CREATE INDEX sessions_by_coach ON sessions (coach_id);
