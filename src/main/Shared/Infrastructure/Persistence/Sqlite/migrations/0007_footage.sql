CREATE TABLE clips (
    link_id TEXT PRIMARY KEY REFERENCES file_links (id) ON DELETE CASCADE,
    song_id TEXT REFERENCES songs (id) ON DELETE SET NULL,
    kind TEXT CHECK (kind IS NULL OR (length(kind) BETWEEN 1 AND 40 AND kind NOT GLOB '*[^a-z_]*')),
    post_key TEXT CHECK (post_key IS NULL OR (length(post_key) BETWEEN 12 AND 40 AND post_key NOT GLOB '*[^0-9A-Za-z:-]*')),
    used_on TEXT CHECK (used_on IS NULL OR date(used_on) IS used_on),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (post_key IS NULL OR used_on IS NULL)
) STRICT, WITHOUT ROWID;
CREATE INDEX clips_song ON clips (song_id, kind);
CREATE INDEX clips_post ON clips (post_key) WHERE post_key IS NOT NULL;
