CREATE TABLE shoots (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    day TEXT NOT NULL CHECK (date(day) IS day),
    created_at TEXT NOT NULL
) STRICT;
ALTER TABLE posts ADD COLUMN shoot_id TEXT REFERENCES shoots (id) ON DELETE SET NULL CHECK (shoot_id IS NULL OR shot_at IS NOT NULL);
CREATE INDEX posts_shoot ON posts (shoot_id) WHERE shoot_id IS NOT NULL;
CREATE TABLE file_links_rebuilt (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    root_id TEXT REFERENCES library_roots (id) ON DELETE RESTRICT,
    relative_path TEXT,
    absolute_path TEXT,
    is_directory INTEGER NOT NULL CHECK (is_directory IN (0, 1)),
    kind TEXT NOT NULL CHECK (kind IN ('folder', 'logic_project', 'voice_memo', 'demo', 'mix', 'master', 'stems', 'artwork', 'visual', 'lyrics', 'notes', 'other')),
    label TEXT CHECK (label IS NULL OR length(label) BETWEEN 1 AND 120),
    version INTEGER CHECK (version IS NULL OR version BETWEEN 1 AND 999),
    song_id TEXT REFERENCES songs (id) ON DELETE CASCADE,
    stage_id TEXT REFERENCES stages (id) ON DELETE CASCADE,
    release_id TEXT REFERENCES releases (id) ON DELETE CASCADE,
    plan_step_id TEXT REFERENCES plan_steps (id) ON DELETE CASCADE,
    added_at TEXT NOT NULL,
    shoot_id TEXT REFERENCES shoots (id) ON DELETE CASCADE,
    CHECK ((song_id IS NOT NULL) + (stage_id IS NOT NULL) + (release_id IS NOT NULL) + (plan_step_id IS NOT NULL) + (shoot_id IS NOT NULL) = 1),
    CHECK ((root_id IS NULL) = (relative_path IS NULL)),
    CHECK ((root_id IS NULL) = (absolute_path IS NOT NULL)),
    CHECK (absolute_path IS NULL OR substr(absolute_path, 1, 1) = '/'),
    CHECK (relative_path IS NULL OR (length(relative_path) >= 1 AND substr(relative_path, 1, 1) <> '/' AND relative_path <> '..' AND relative_path NOT LIKE '../%'))
) STRICT;
INSERT INTO file_links_rebuilt (id, root_id, relative_path, absolute_path, is_directory, kind, label, version, song_id, stage_id, release_id, plan_step_id, added_at)
    SELECT id, root_id, relative_path, absolute_path, is_directory, kind, label, version, song_id, stage_id, release_id, plan_step_id, added_at FROM file_links;
DROP TABLE file_links;
ALTER TABLE file_links_rebuilt RENAME TO file_links;
CREATE UNIQUE INDEX file_links_location_per_target ON file_links (coalesce(root_id, ''), coalesce(relative_path, absolute_path), coalesce(song_id, stage_id, release_id, plan_step_id, shoot_id));
CREATE INDEX file_links_song ON file_links (song_id);
CREATE INDEX file_links_stage ON file_links (stage_id);
CREATE INDEX file_links_release ON file_links (release_id);
CREATE INDEX file_links_plan_step ON file_links (plan_step_id);
CREATE INDEX file_links_shoot ON file_links (shoot_id);
CREATE INDEX file_links_root ON file_links (root_id);
