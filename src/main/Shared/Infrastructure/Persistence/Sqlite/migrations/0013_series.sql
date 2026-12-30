CREATE TABLE series (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    premise TEXT CHECK (premise IS NULL OR length(premise) BETWEEN 1 AND 160),
    rules TEXT CHECK (rules IS NULL OR length(rules) BETWEEN 1 AND 2000),
    kind TEXT CHECK (kind IS NULL OR (length(kind) BETWEEN 1 AND 40 AND kind NOT GLOB '*[^a-z_]*')),
    features_songs INTEGER NOT NULL CHECK (features_songs IN (0, 1)),
    state TEXT NOT NULL CHECK (state IN ('pilot', 'active', 'paused', 'ended')),
    every_days INTEGER NOT NULL CHECK (every_days BETWEEN 1 AND 28),
    first_on TEXT CHECK (first_on IS NULL OR date(first_on) IS first_on),
    cadence_before TEXT NOT NULL DEFAULT '' CHECK (length(cadence_before) <= 4000 AND cadence_before NOT GLOB '*[^0-9:,-]*'),
    state_before_rhythm TEXT CHECK (state_before_rhythm IS NULL OR state_before_rhythm IN ('pilot', 'active', 'paused')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (first_on IS NULL OR state IN ('pilot', 'active'))
) STRICT;
CREATE UNIQUE INDEX series_name ON series (name COLLATE NOCASE);
INSERT INTO series (id, name, premise, rules, kind, features_songs, state, every_days, first_on, cadence_before, created_at, updated_at)
    VALUES ('01KBY0PERF0RMANCE000000000', 'Performance', NULL, NULL, 'performance', 1, 'active', 7, NULL, '',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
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
    shot_at TEXT,
    cut_at TEXT CHECK (cut_at IS NULL OR shot_at IS NOT NULL),
    shoot_id TEXT REFERENCES shoots (id) ON DELETE SET NULL CHECK (shoot_id IS NULL OR shot_at IS NOT NULL),
    series_id TEXT REFERENCES series (id),
    CHECK ((status IN ('done', 'skipped')) = (completed_at IS NOT NULL)),
    CHECK (slot IS NOT NULL OR moved = 0),
    CHECK (song_id IS NOT NULL OR title IS NOT NULL OR series_id IS NOT NULL)
) STRICT;
INSERT INTO posts_rebuilt (id, slot, day, moved, song_id, kind, title, notes, status, completed_at, created_at, updated_at, shot_at, cut_at, shoot_id,
    series_id)
    SELECT id, slot, day, moved, song_id, kind, title, notes, status, completed_at, created_at, updated_at, shot_at, cut_at, shoot_id,
    CASE WHEN slot GLOB 'r:*' OR slot GLOB 'w:*' THEN '01KBY0PERF0RMANCE000000000' END FROM posts;
DROP TABLE posts;
ALTER TABLE posts_rebuilt RENAME TO posts;
CREATE INDEX posts_day ON posts (day);
CREATE INDEX posts_song ON posts (song_id);
CREATE INDEX posts_shoot ON posts (shoot_id) WHERE shoot_id IS NOT NULL;
CREATE INDEX posts_series ON posts (series_id) WHERE series_id IS NOT NULL;
ALTER TABLE preferences ADD COLUMN rhythm_series_id TEXT REFERENCES series (id);
UPDATE preferences SET rhythm_series_id = '01KBY0PERF0RMANCE000000000';
