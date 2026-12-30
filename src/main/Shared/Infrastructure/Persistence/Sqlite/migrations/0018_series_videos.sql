ALTER TABLE series ADD COLUMN other_videos TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN episode_from TEXT CHECK (episode_from IS NULL OR length(episode_from) = 10);
ALTER TABLE posts ADD COLUMN covers_day TEXT CHECK (covers_day IS NULL OR length(covers_day) = 10);
UPDATE posts SET episode_from = substr(slot, -10) WHERE slot LIKE 'e:%';
