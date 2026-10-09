CREATE TABLE task_sharing (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
    instance_id TEXT NOT NULL CHECK (length(instance_id) = 26),
    feed_seq INTEGER NOT NULL CHECK (feed_seq >= 0),
    journal_epoch TEXT CHECK (journal_epoch IS NULL OR length(journal_epoch) BETWEEN 1 AND 64),
    applied_through INTEGER NOT NULL CHECK (applied_through >= 0),
    last_feed_at TEXT,
    last_seen_at TEXT,
    last_applied_at TEXT,
    last_applied_count INTEGER NOT NULL CHECK (last_applied_count >= 0),
    refusals TEXT NOT NULL CHECK (json_valid(refusals) AND json_type(refusals) = 'array' AND length(refusals) <= 20000),
    last_error TEXT CHECK (last_error IS NULL OR length(last_error) <= 500)
) STRICT;
