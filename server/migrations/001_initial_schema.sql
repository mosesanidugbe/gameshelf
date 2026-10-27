CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT users_email_not_blank CHECK (length(trim(email)) > 0),
  CONSTRAINT users_password_hash_not_blank CHECK (length(trim(password_hash)) > 0)
);

CREATE UNIQUE INDEX users_email_lower_unique ON users (lower(email));

CREATE TABLE games (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL,
  provider_game_id TEXT NOT NULL,
  title TEXT NOT NULL,
  cover_url TEXT,
  release_date DATE,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT games_provider_not_blank CHECK (length(trim(provider)) > 0),
  CONSTRAINT games_provider_game_id_not_blank CHECK (length(trim(provider_game_id)) > 0),
  CONSTRAINT games_title_not_blank CHECK (length(trim(title)) > 0),
  CONSTRAINT games_provider_game_unique UNIQUE (provider, provider_game_id)
);

CREATE TABLE library_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'backlog',
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  personal_rating SMALLINT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT library_entries_status_valid CHECK (
    status IN ('backlog', 'playing', 'completed', 'on_hold', 'dropped')
  ),
  CONSTRAINT library_entries_rating_valid CHECK (
    personal_rating IS NULL OR personal_rating BETWEEN 1 AND 10
  ),
  CONSTRAINT library_entries_user_game_unique UNIQUE (user_id, game_id)
);

CREATE INDEX library_entries_user_status_idx ON library_entries (user_id, status);
CREATE INDEX library_entries_game_id_idx ON library_entries (game_id);
