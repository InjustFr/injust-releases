CREATE TABLE posts_rebuilt (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    slot TEXT UNIQUE CHECK (slot IS NULL OR (length(slot) BETWEEN 12 AND 40 AND slot NOT GLOB '*[^0-9A-Za-z:-]*')),
    day TEXT NOT NULL CHECK (date(day) IS day),
    moved INTEGER NOT NULL CHECK (moved IN (0, 1)),
    song_id TEXT REFERENCES songs (id) ON DELETE CASCADE,
    kind TEXT CHECK (kind IS NULL OR (length(kind) BETWEEN 1 AND 40 AND kind NOT GLOB '*[^a-z_]*')),
    title TEXT CHECK (title IS NULL OR length(title) BETWEEN 1 AND 120),
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 2000),
    status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done', 'skipped')),
    completed_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK ((status IN ('done', 'skipped')) = (completed_at IS NOT NULL)),
    CHECK (slot IS NOT NULL OR moved = 0),
    CHECK (song_id IS NOT NULL OR title IS NOT NULL)
) STRICT;
INSERT INTO posts_rebuilt (id, slot, day, moved, song_id, kind, title, notes, status, completed_at, created_at, updated_at)
    SELECT id, slot, day, moved, song_id, kind, title, notes, status, completed_at, created_at, updated_at FROM posts;
DROP TABLE posts;
ALTER TABLE posts_rebuilt RENAME TO posts;
CREATE INDEX posts_day ON posts (day);
CREATE INDEX posts_song ON posts (song_id);
