ALTER TABLE task_sharing ADD COLUMN target TEXT NOT NULL DEFAULT 'super_productivity' CHECK (target IN ('super_productivity', 'mossydew'));
ALTER TABLE task_sharing ADD COLUMN mossydew_url TEXT CHECK (mossydew_url IS NULL OR length(mossydew_url) BETWEEN 1 AND 500);
ALTER TABLE task_sharing ADD COLUMN mossydew_token TEXT CHECK (mossydew_token IS NULL OR length(mossydew_token) BETWEEN 1 AND 4096);
