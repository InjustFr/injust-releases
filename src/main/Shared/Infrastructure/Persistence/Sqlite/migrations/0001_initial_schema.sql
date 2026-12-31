CREATE TABLE library_roots (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(name) BETWEEN 1 AND 60),
    path TEXT NOT NULL UNIQUE CHECK (substr(path, 1, 1) = '/'),
    position INTEGER NOT NULL CHECK (position >= 0),
    created_at TEXT NOT NULL
) STRICT;

CREATE TABLE songs (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    bpm REAL CHECK (bpm IS NULL OR bpm BETWEEN 20 AND 400),
    musical_key TEXT CHECK (musical_key IS NULL OR length(musical_key) <= 12),
    tuning TEXT CHECK (tuning IS NULL OR length(tuning) BETWEEN 1 AND 40),
    duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds BETWEEN 1 AND 5999),
    isrc TEXT CHECK (isrc IS NULL OR length(isrc) = 12),
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
    final_master_link_id TEXT REFERENCES file_links (id) ON DELETE SET NULL,
    shelved_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
) STRICT;
CREATE UNIQUE INDEX songs_isrc ON songs (isrc) WHERE isrc IS NOT NULL;

CREATE TABLE stages (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    song_id TEXT NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
    template_key TEXT,
    title TEXT CHECK (title IS NULL OR length(title) BETWEEN 1 AND 60),
    position INTEGER NOT NULL CHECK (position >= 0),
    status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done', 'skipped')),
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 2000),
    started_at TEXT,
    completed_at TEXT,
    CHECK (template_key IS NOT NULL OR title IS NOT NULL),
    UNIQUE (song_id, template_key)
) STRICT;
CREATE INDEX stages_song ON stages (song_id, position);

CREATE TABLE releases (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 120),
    type TEXT NOT NULL CHECK (type IN ('single', 'ep', 'album')),
    release_on TEXT CHECK (release_on IS NULL OR date(release_on) IS release_on),
    parent_id TEXT REFERENCES releases (id) ON DELETE SET NULL,
    tone TEXT NOT NULL CHECK (tone IN ('berry', 'honey', 'moss', 'fjord', 'heather', 'blossom', 'lichen', 'rust')),
    upc TEXT CHECK (upc IS NULL OR (length(upc) IN (12, 13) AND upc NOT GLOB '*[^0-9]*')),
    cover_link_id TEXT REFERENCES file_links (id) ON DELETE SET NULL,
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
    celebrated_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    CHECK (parent_id IS NULL OR type = 'single'),
    CHECK (parent_id IS NULL OR parent_id <> id)
) STRICT;
CREATE INDEX releases_parent ON releases (parent_id);
CREATE UNIQUE INDEX releases_upc ON releases (upc) WHERE upc IS NOT NULL;

CREATE TABLE tracks (
    release_id TEXT NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    song_id TEXT NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
    position INTEGER NOT NULL CHECK (position >= 1),
    added_at TEXT NOT NULL,
    PRIMARY KEY (release_id, song_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX tracks_song ON tracks (song_id);

CREATE TABLE plan_steps (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    release_id TEXT NOT NULL REFERENCES releases (id) ON DELETE CASCADE,
    template_key TEXT,
    title TEXT CHECK (title IS NULL OR length(title) BETWEEN 1 AND 120),
    notes TEXT CHECK (notes IS NULL OR length(notes) <= 2000),
    phase TEXT NOT NULL CHECK (phase IN ('production', 'visuals', 'distribution', 'pitching', 'promotion', 'release', 'review')),
    offset_days INTEGER NOT NULL CHECK (offset_days BETWEEN -730 AND 365),
    pinned_on TEXT CHECK (pinned_on IS NULL OR date(pinned_on) IS pinned_on),
    moved INTEGER NOT NULL CHECK (moved IN (0, 1)),
    status TEXT NOT NULL CHECK (status IN ('todo', 'in_progress', 'done', 'skipped')),
    position INTEGER NOT NULL CHECK (position >= 0),
    completed_at TEXT,
    created_at TEXT NOT NULL,
    CHECK (template_key IS NOT NULL OR title IS NOT NULL),
    UNIQUE (release_id, template_key)
) STRICT;
CREATE INDEX plan_steps_release ON plan_steps (release_id);

CREATE TABLE file_links (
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
    CHECK ((song_id IS NOT NULL) + (stage_id IS NOT NULL) + (release_id IS NOT NULL) + (plan_step_id IS NOT NULL) = 1),
    CHECK ((root_id IS NULL) = (relative_path IS NULL)),
    CHECK ((root_id IS NULL) = (absolute_path IS NOT NULL)),
    CHECK (absolute_path IS NULL OR substr(absolute_path, 1, 1) = '/'),
    CHECK (relative_path IS NULL OR (length(relative_path) >= 1 AND substr(relative_path, 1, 1) <> '/' AND relative_path <> '..' AND relative_path NOT LIKE '../%'))
) STRICT;
CREATE UNIQUE INDEX file_links_location_per_target ON file_links (coalesce(root_id, ''), coalesce(relative_path, absolute_path), coalesce(song_id, stage_id, release_id, plan_step_id));
CREATE INDEX file_links_song ON file_links (song_id);
CREATE INDEX file_links_stage ON file_links (stage_id);
CREATE INDEX file_links_release ON file_links (release_id);
CREATE INDEX file_links_plan_step ON file_links (plan_step_id);
CREATE INDEX file_links_root ON file_links (root_id);

CREATE TABLE preferences (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    language TEXT CHECK (language IS NULL OR language IN ('en', 'fr')),
    appearance TEXT NOT NULL CHECK (appearance IN ('system', 'light', 'dark')),
    backup_enabled INTEGER NOT NULL CHECK (backup_enabled IN (0, 1)),
    backup_folder TEXT CHECK (backup_folder IS NULL OR substr(backup_folder, 1, 1) = '/'),
    last_backup_at TEXT,
    last_backup_error TEXT CHECK (last_backup_error IS NULL OR length(last_backup_error) <= 500),
    onboarded_at TEXT,
    CHECK (backup_enabled = 0 OR backup_folder IS NOT NULL)
) STRICT;
INSERT INTO preferences (id, language, appearance, backup_enabled) VALUES (1, NULL, 'system', 0);
