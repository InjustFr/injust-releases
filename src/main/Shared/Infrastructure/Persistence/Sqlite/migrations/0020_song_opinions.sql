ALTER TABLE songs ADD COLUMN take TEXT CHECK (take IN ('like', 'unsure', 'dislike'));
ALTER TABLE songs ADD COLUMN closeness TEXT CHECK (closeness IN ('rough', 'getting_there', 'nearly_there'));
