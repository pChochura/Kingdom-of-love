-- Times are in milliseconds since 1970. What is called a hash is SHA-256 in base64url: no key or token is ever stored itself.

CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('google', 'apple')),
  subject TEXT NOT NULL, -- who this is to the provider: the only thing known about a player
  created INTEGER NOT NULL,
  UNIQUE (provider, subject)
) STRICT;

CREATE TABLE sessions (
  token TEXT PRIMARY KEY, -- a hash
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_account ON sessions (account, expires);
CREATE INDEX sessions_expires ON sessions (expires);

-- Numbers given out for signing in, each good for one time.
CREATE TABLE nonces (nonce TEXT PRIMARY KEY, expires INTEGER NOT NULL) STRICT;
CREATE INDEX nonces_expires ON nonces (expires);

-- Kingdoms at the World Fair. They belong to a device or to an account.
CREATE TABLE kingdoms (
  id TEXT PRIMARY KEY,
  device TEXT, -- hash of the key the device keeps
  account TEXT REFERENCES accounts (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  day INTEGER NOT NULL,
  people INTEGER NOT NULL,
  islands INTEGER NOT NULL,
  start TEXT NOT NULL, -- 'classic' and so on, or the code of a random map
  theme TEXT, -- the week whose theme it was made for
  flowers INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL,
  changed INTEGER NOT NULL,
  CHECK ((device IS NULL) <> (account IS NULL))
) STRICT;
CREATE INDEX kingdoms_device ON kingdoms (device) WHERE device IS NOT NULL;
CREATE INDEX kingdoms_account ON kingdoms (account) WHERE account IS NOT NULL;
CREATE INDEX kingdoms_new ON kingdoms (hidden, created, id);
CREATE INDEX kingdoms_flowers ON kingdoms (hidden, flowers, created, id);
CREATE INDEX kingdoms_theme ON kingdoms (theme, hidden, created, id) WHERE theme IS NOT NULL;
CREATE INDEX kingdoms_theme_flowers ON kingdoms (theme, hidden, flowers, created, id) WHERE theme IS NOT NULL;
CREATE INDEX kingdoms_start ON kingdoms (start, hidden, created, id);
CREATE INDEX kingdoms_start_flowers ON kingdoms (start, hidden, flowers, created, id);

-- The large part, apart from the lists.
CREATE TABLE contents (
  kingdom TEXT PRIMARY KEY REFERENCES kingdoms (id) ON DELETE CASCADE,
  save TEXT NOT NULL,
  type TEXT NOT NULL, -- of the picture
  picture TEXT NOT NULL -- in base64: the database hands out bytes only as long lists of numbers
) STRICT;

CREATE TABLE bouquets (
  kingdom TEXT NOT NULL REFERENCES kingdoms (id) ON DELETE CASCADE,
  giver TEXT NOT NULL, -- hash of kingdom and device key, so nobody can tell what else a device liked
  PRIMARY KEY (kingdom, giver)
) STRICT, WITHOUT ROWID;
CREATE TRIGGER bouquet_given AFTER INSERT ON bouquets BEGIN UPDATE kingdoms SET flowers = flowers + 1 WHERE id = new.kingdom; END;
CREATE TRIGGER bouquet_taken AFTER DELETE ON bouquets BEGIN UPDATE kingdoms SET flowers = flowers - 1 WHERE id = old.kingdom; END;

CREATE TABLE reports (
  kingdom TEXT NOT NULL REFERENCES kingdoms (id) ON DELETE CASCADE,
  reporter TEXT NOT NULL, -- a hash like that of a giver
  reason TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY (kingdom, reporter)
) STRICT, WITHOUT ROWID;

-- What the owner chose for a week ('2026-W53', a theme) or a month ('2026-12', a map). Without a row the calendar chooses.
CREATE TABLE calendar (period TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;

-- Kingdoms saved online.
CREATE TABLE saves (
  id TEXT PRIMARY KEY,
  account TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  name TEXT NOT NULL,
  day INTEGER NOT NULL,
  people INTEGER NOT NULL,
  islands INTEGER NOT NULL,
  start TEXT NOT NULL,
  retired INTEGER NOT NULL,
  digest TEXT NOT NULL, -- of name and content, to know a call that is sent twice
  copy_of TEXT, -- after a conflict: the kingdom this one was meant to replace
  created INTEGER NOT NULL,
  changed INTEGER NOT NULL,
  content TEXT NOT NULL -- { save, journal }
) STRICT;
CREATE INDEX saves_account ON saves (account, changed);

-- How often an address did something today. key: a keyed hash of address, day and deed. Gone soon after midnight UTC.
CREATE TABLE quotas (key TEXT PRIMARY KEY, used INTEGER NOT NULL, expires INTEGER NOT NULL) STRICT, WITHOUT ROWID;
CREATE INDEX quotas_expires ON quotas (expires);
