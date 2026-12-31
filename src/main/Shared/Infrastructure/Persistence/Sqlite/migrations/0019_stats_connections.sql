CREATE TABLE stats_connections (
    platform TEXT PRIMARY KEY CHECK (platform IN ('instagram', 'tiktok', 'youtube_shorts')),
    connection_id TEXT NOT NULL CHECK (length(connection_id) = 26),
    sealed_token TEXT NOT NULL CHECK (length(sealed_token) > 0),
    saved_at TEXT NOT NULL,
    ends_at TEXT,
    last_good_at TEXT,
    last_error TEXT CHECK (last_error IS NULL OR last_error IN ('offline', 'refused', 'limit', 'incomplete')),
    refused INTEGER NOT NULL CHECK (refused IN (0, 1)),
    reels INTEGER CHECK (reels IS NULL OR reels >= 0)
) STRICT;
