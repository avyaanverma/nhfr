-- Identity secrets stay outside user_accounts so profile queries never select them.
CREATE UNIQUE INDEX IF NOT EXISTS user_email_lower_unique ON user_accounts (lower(email));
CREATE TABLE IF NOT EXISTS account_credentials (
  user_id uuid PRIMARY KEY REFERENCES user_accounts(id) ON DELETE CASCADE,
  password_hash text NOT NULL
);
CREATE TABLE IF NOT EXISTS account_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES user_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON account_sessions(expires_at);
CREATE TABLE IF NOT EXISTS auth_limits (
  bucket text PRIMARY KEY,
  tries integer NOT NULL,
  expires_at timestamptz NOT NULL
);
ALTER TABLE account_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON account_credentials, account_sessions, auth_limits FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON account_credentials, account_sessions, auth_limits FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON account_credentials, account_sessions, auth_limits FROM authenticated;
  END IF;
END $$;
