ALTER TABLE users ADD COLUMN pending_email TEXT;
CREATE UNIQUE INDEX users_pending_email_lower_unique ON users (lower(pending_email)) WHERE pending_email IS NOT NULL;
