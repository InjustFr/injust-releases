ALTER TABLE series ADD COLUMN videos_per_shoot INTEGER NOT NULL DEFAULT 1 CHECK (videos_per_shoot BETWEEN 1 AND 60);
UPDATE series SET videos_per_shoot = (SELECT shoot_batch FROM preferences WHERE id = 1)
    WHERE id = (SELECT rhythm_series_id FROM preferences WHERE id = 1);
ALTER TABLE shoots ADD COLUMN series_id TEXT REFERENCES series (id);
UPDATE shoots SET series_id = (SELECT min(posts.series_id) FROM posts WHERE posts.shoot_id = shoots.id
    HAVING count(*) = count(posts.series_id) AND count(DISTINCT posts.series_id) = 1);
