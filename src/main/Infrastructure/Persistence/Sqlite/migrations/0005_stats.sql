CREATE TABLE stat_imports (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    format TEXT NOT NULL CHECK (length(format) BETWEEN 1 AND 40 AND format NOT GLOB '*[^a-z0-9_]*'),
    file_name TEXT NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
    entry_name TEXT CHECK (entry_name IS NULL OR length(entry_name) BETWEEN 1 AND 255),
    sha256 TEXT NOT NULL UNIQUE CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
    as_of TEXT NOT NULL CHECK (date(as_of) IS as_of),
    period TEXT CHECK (period IS NULL OR period IN ('7day', '28day', '12months', 'all', 'unknown')),
    song_id TEXT REFERENCES songs (id) ON DELETE SET NULL,
    row_count INTEGER NOT NULL CHECK (row_count BETWEEN 0 AND 50000),
    imported_at TEXT NOT NULL
) STRICT;

CREATE TABLE stat_rows (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    import_id TEXT NOT NULL REFERENCES stat_imports (id) ON DELETE CASCADE,
    source TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 20 AND source NOT GLOB '*[^a-z_]*'),
    grain TEXT NOT NULL CHECK (grain IN ('song_period', 'song_day', 'artist_day', 'post')),
    external_key TEXT NOT NULL CHECK (length(external_key) BETWEEN 1 AND 300),
    day TEXT CHECK (day IS NULL OR date(day) IS day),
    published_at TEXT CHECK (published_at IS NULL OR length(published_at) BETWEEN 10 AND 16),
    label TEXT CHECK (label IS NULL OR length(label) BETWEEN 1 AND 200),
    is_video INTEGER NOT NULL CHECK (is_video IN (0, 1)),
    song_id TEXT REFERENCES songs (id) ON DELETE SET NULL,
    post_key TEXT CHECK (post_key IS NULL OR (length(post_key) BETWEEN 12 AND 40 AND post_key NOT GLOB '*[^0-9A-Za-z:-]*')),
    match TEXT NOT NULL CHECK (match IN ('auto', 'alias', 'manual', 'none', 'ignored', 'not_video')),
    metrics TEXT NOT NULL CHECK (json_valid(metrics) AND json_type(metrics) = 'object' AND length(metrics) <= 2000)
) STRICT;
CREATE UNIQUE INDEX stat_rows_once ON stat_rows (import_id, grain, external_key, coalesce(day, ''));
CREATE INDEX stat_rows_key ON stat_rows (source, grain, external_key, day);
CREATE INDEX stat_rows_song ON stat_rows (song_id);
CREATE INDEX stat_rows_post ON stat_rows (post_key) WHERE post_key IS NOT NULL;

CREATE TABLE stat_aliases (
    source TEXT NOT NULL CHECK (length(source) BETWEEN 1 AND 20 AND source NOT GLOB '*[^a-z_]*'),
    external_key TEXT NOT NULL CHECK (length(external_key) BETWEEN 1 AND 300),
    song_id TEXT REFERENCES songs (id) ON DELETE CASCADE,
    post_key TEXT CHECK (post_key IS NULL OR (length(post_key) BETWEEN 12 AND 40 AND post_key NOT GLOB '*[^0-9A-Za-z:-]*')),
    ignored INTEGER NOT NULL CHECK (ignored IN (0, 1)),
    created_at TEXT NOT NULL,
    CHECK (ignored + (song_id IS NOT NULL) + (post_key IS NOT NULL) = 1),
    PRIMARY KEY (source, external_key)
) STRICT, WITHOUT ROWID;
