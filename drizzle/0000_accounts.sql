CREATE TABLE accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK (role IN ('customer','admin')), salt TEXT NOT NULL, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX sessions_expiry ON sessions(expires_at);
--> statement-breakpoint
CREATE TABLE auth_limits (bucket TEXT NOT NULL, window_id INTEGER NOT NULL, hits INTEGER NOT NULL, PRIMARY KEY (bucket, window_id));
--> statement-breakpoint
CREATE INDEX auth_limits_window ON auth_limits(window_id);