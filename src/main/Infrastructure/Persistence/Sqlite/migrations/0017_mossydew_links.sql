CREATE TABLE mossydew_links (
    item TEXT PRIMARY KEY CHECK (length(item) BETWEEN 1 AND 99),
    task_id TEXT NOT NULL UNIQUE CHECK (length(task_id) BETWEEN 1 AND 64),
    revision TEXT CHECK (revision IS NULL OR length(revision) BETWEEN 1 AND 16),
    done INTEGER NOT NULL CHECK (done IN (0, 1)),
    pending TEXT CHECK (pending IS NULL OR pending IN ('complete', 'reopen', 'delete'))
) STRICT;
ALTER TABLE task_sharing ADD COLUMN mossydew_cursor TEXT CHECK (mossydew_cursor IS NULL OR length(mossydew_cursor) BETWEEN 1 AND 64);
