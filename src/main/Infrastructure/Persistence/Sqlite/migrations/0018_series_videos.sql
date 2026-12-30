ALTER TABLE series ADD COLUMN other_videos TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN episode_from TEXT CHECK (episode_from IS NULL OR length(episode_from) = 10);
