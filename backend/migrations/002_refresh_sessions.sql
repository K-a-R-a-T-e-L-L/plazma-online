CREATE TABLE refresh_sessions (
  id uuid PRIMARY KEY,
  subject text NOT NULL,
  expires_at timestamptz NOT NULL
);
