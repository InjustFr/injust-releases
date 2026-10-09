CREATE TABLE promotion_marks (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    song_id TEXT NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
    day TEXT NOT NULL CHECK (date(day) IS day),
    mark TEXT NOT NULL CHECK (mark IN ('start', 'stop')),
    created_at TEXT NOT NULL,
    UNIQUE (song_id, day)
) STRICT;
CREATE INDEX promotion_marks_song ON promotion_marks (song_id, day);

CREATE TABLE posts (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    slot TEXT UNIQUE CHECK (slot IS NULL OR (length(slot) BETWEEN 12 AND 40 AND slot NOT GLOB '*[^0-9A-Za-z:-]*')),
    day TEXT NOT NULL CHECK (date(day) IS day),
    moved INTEGER NOT NULL CHECK (moved IN (0, 1)),
    song_id TEXT REFERENCES songs (id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (length(kind) BETWEEN 1 AND 40 AND kind NOT GLOB '*[^a-z_]*'),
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
CREATE INDEX posts_day ON posts (day);
CREATE INDEX posts_song ON posts (song_id);

ALTER TABLE preferences ADD COLUMN post_every_days INTEGER NOT NULL DEFAULT 2 CHECK (post_every_days BETWEEN 1 AND 7);
ALTER TABLE preferences ADD COLUMN posts_day_before INTEGER NOT NULL DEFAULT 1 CHECK (posts_day_before BETWEEN 0 AND 3);
ALTER TABLE preferences ADD COLUMN posts_release_day INTEGER NOT NULL DEFAULT 3 CHECK (posts_release_day BETWEEN 0 AND 3);
ALTER TABLE preferences ADD COLUMN posts_day_after INTEGER NOT NULL DEFAULT 1 CHECK (posts_day_after BETWEEN 0 AND 3);
ALTER TABLE preferences ADD COLUMN post_platforms TEXT NOT NULL DEFAULT 'instagram,tiktok,youtube_shorts' CHECK (length(post_platforms) BETWEEN 1 AND 60 AND post_platforms NOT GLOB '*[^a-z_,]*');
