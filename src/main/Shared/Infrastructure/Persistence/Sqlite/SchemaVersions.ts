import { SCHEMA_MIGRATIONS } from './SchemaMigrations';

function versionOf(name: string): number {
    const migration = SCHEMA_MIGRATIONS.find((candidate) => candidate.name === name);
    if (migration === undefined) {
        throw new Error(`No migration named ${name}`);
    }
    return migration.version;
}

export const PUBLISHING_SCHEMA_VERSION: number = versionOf('publishing');

export const TASK_SHARING_SCHEMA_VERSION: number = versionOf('task sharing');

export const STATS_SCHEMA_VERSION: number = versionOf('stats');

export const RELEASE_SHEET_SCHEMA_VERSION: number = versionOf('release sheet');
export const FOOTAGE_SCHEMA_VERSION: number = versionOf('footage');

export const VIDEO_STEPS_SCHEMA_VERSION: number = versionOf('video steps');

export const SHOOTS_SCHEMA_VERSION: number = versionOf('shoots');

export const RHYTHM_HISTORY_SCHEMA_VERSION: number = versionOf('rhythm history');

export const SERIES_SCHEMA_VERSION: number = versionOf('series');

export const DROP_FEATURES_SONGS_SCHEMA_VERSION: number = versionOf('drop features songs');

export const BLANK_POSTS_SCHEMA_VERSION: number = versionOf('blank posts');

export const SHOOT_SERIES_SCHEMA_VERSION: number = versionOf('shoot series');

export const SERIES_VIDEOS_SCHEMA_VERSION: number = versionOf('series videos');

export const SONG_OPINIONS_SCHEMA_VERSION: number = versionOf('song opinions');
