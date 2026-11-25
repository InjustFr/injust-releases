ALTER TABLE preferences ADD COLUMN post_rhythm_before TEXT NOT NULL DEFAULT '' CHECK (length(post_rhythm_before) <= 4000 AND post_rhythm_before NOT GLOB '*[^0-9:,-]*');
