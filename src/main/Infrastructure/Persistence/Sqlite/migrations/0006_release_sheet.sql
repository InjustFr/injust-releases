ALTER TABLE preferences ADD COLUMN artist_name TEXT CHECK (artist_name IS NULL OR length(artist_name) BETWEEN 1 AND 120);
ALTER TABLE preferences ADD COLUMN label_name TEXT CHECK (label_name IS NULL OR length(label_name) BETWEEN 1 AND 120);

ALTER TABLE releases ADD COLUMN genre TEXT CHECK (genre IS NULL OR length(genre) BETWEEN 1 AND 40);
ALTER TABLE releases ADD COLUMN subgenre TEXT CHECK (subgenre IS NULL OR length(subgenre) BETWEEN 1 AND 40);

ALTER TABLE songs ADD COLUMN version_label TEXT CHECK (version_label IS NULL OR length(version_label) BETWEEN 1 AND 40);
ALTER TABLE songs ADD COLUMN language TEXT CHECK (language IS NULL OR (length(language) = 2 AND language NOT GLOB '*[^a-z]*'));
ALTER TABLE songs ADD COLUMN explicit INTEGER CHECK (explicit IS NULL OR explicit IN (0, 1));
ALTER TABLE songs ADD COLUMN instrumental INTEGER NOT NULL DEFAULT 0 CHECK (instrumental IN (0, 1));
ALTER TABLE songs ADD COLUMN lyrics TEXT CHECK (lyrics IS NULL OR length(lyrics) BETWEEN 1 AND 10000);
ALTER TABLE songs ADD COLUMN preview_start_seconds INTEGER CHECK (preview_start_seconds IS NULL OR preview_start_seconds BETWEEN 0 AND 5998);
ALTER TABLE songs ADD COLUMN iswc TEXT CHECK (iswc IS NULL OR (length(iswc) = 11 AND substr(iswc, 1, 1) = 'T' AND substr(iswc, 2) NOT GLOB '*[^0-9]*'));
ALTER TABLE songs ADD COLUMN publisher TEXT CHECK (publisher IS NULL OR length(publisher) BETWEEN 1 AND 120);
ALTER TABLE songs ADD COLUMN sacem_follow_phono INTEGER NOT NULL DEFAULT 0 CHECK (sacem_follow_phono IN (0, 1));
ALTER TABLE songs ADD COLUMN sacem_declared_on TEXT CHECK (sacem_declared_on IS NULL OR date(sacem_declared_on) IS sacem_declared_on);
CREATE UNIQUE INDEX songs_iswc ON songs (iswc) WHERE iswc IS NOT NULL;

CREATE TABLE contributors (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    credited_name TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(credited_name) BETWEEN 1 AND 120),
    legal_name TEXT CHECK (legal_name IS NULL OR length(legal_name) BETWEEN 3 AND 120),
    is_self INTEGER NOT NULL CHECK (is_self IN (0, 1)),
    sacem_member INTEGER NOT NULL CHECK (sacem_member IN (0, 1)),
    ipi TEXT CHECK (ipi IS NULL OR (length(ipi) BETWEEN 9 AND 11 AND ipi NOT GLOB '*[^0-9]*')),
    coad TEXT CHECK (coad IS NULL OR (length(coad) BETWEEN 1 AND 12 AND coad NOT GLOB '*[^0-9]*')),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
) STRICT;
CREATE UNIQUE INDEX contributors_self ON contributors (is_self) WHERE is_self = 1;

CREATE TABLE song_writers (
    song_id TEXT NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
    contributor_id TEXT NOT NULL REFERENCES contributors (id) ON DELETE RESTRICT,
    lyrics INTEGER NOT NULL CHECK (lyrics IN (0, 1)),
    music INTEGER NOT NULL CHECK (music IN (0, 1)),
    share_bp INTEGER CHECK (share_bp IS NULL OR share_bp BETWEEN 1 AND 10000),
    position INTEGER NOT NULL CHECK (position >= 0),
    CHECK (lyrics + music >= 1),
    PRIMARY KEY (song_id, contributor_id)
) STRICT, WITHOUT ROWID;
CREATE INDEX song_writers_contributor ON song_writers (contributor_id);

CREATE TABLE song_credits (
    id TEXT PRIMARY KEY CHECK (length(id) = 26),
    song_id TEXT NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
    contributor_id TEXT NOT NULL REFERENCES contributors (id) ON DELETE RESTRICT,
    role TEXT NOT NULL CHECK (role IN ('producer', 'performer', 'featured', 'mixing_engineer', 'mastering_engineer')),
    instrument TEXT CHECK ((instrument IS NULL) = (role <> 'performer') AND (instrument IS NULL OR length(instrument) BETWEEN 1 AND 40)),
    position INTEGER NOT NULL CHECK (position >= 0)
) STRICT;
CREATE UNIQUE INDEX song_credits_once ON song_credits (song_id, contributor_id, role, coalesce(instrument, ''));
CREATE INDEX song_credits_song ON song_credits (song_id, position);
CREATE INDEX song_credits_contributor ON song_credits (contributor_id);
