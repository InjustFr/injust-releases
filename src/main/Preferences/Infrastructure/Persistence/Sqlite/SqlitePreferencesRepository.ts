import { Appearance, isAppearance } from '../../../Domain/Appearance';
import { ArtistIdentity } from '../../../Domain/ArtistIdentity';
import { BackupPolicy } from '../../../Domain/BackupPolicy';
import { isLanguage } from '../../../Domain/Language';
import { PostPlatforms } from '../../../Domain/PostPlatforms';
import { Preferences } from '../../../Domain/Preferences';
import { PublishingSettings } from '../../../Domain/PublishingSettings';
import type { PreferencesRepository } from '../../../Domain/PreferencesRepository';
import { Day } from '../../../../Shared/Domain/Day';
import type { Id } from '../../../../Shared/Domain/Id';
import { Instant } from '../../../../Shared/Domain/Instant';
import type { PreferencesRow } from '../../../../Shared/Infrastructure/Persistence/Sqlite/Rows';
import type { SqliteDatabase } from '../../../../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';

const instantOrNull = (value: string | null): Instant | null => (value === null ? null : Instant.of(value));

export class SqlitePreferencesRepository implements PreferencesRepository {
    constructor(private readonly database: SqliteDatabase) {}

    get(): Preferences {
        const row = this.database.get<PreferencesRow>(
            `SELECT language, appearance, backup_enabled, backup_folder, last_backup_at, last_backup_error, onboarded_at,
                post_every_days, posts_day_before, posts_release_day, posts_day_after, post_platforms, shoot_batch, post_rhythm_before, artist_name, label_name,
                rhythm_series_id
                FROM preferences WHERE id = 1`,
        );
        if (row === undefined) {
            throw new Error('The preferences row is missing.');
        }
        return Preferences.restore({
            language: row.language !== null && isLanguage(row.language) ? row.language : null,
            appearance: isAppearance(row.appearance) ? row.appearance : Appearance.System,
            backup: BackupPolicy.of(row.backup_enabled === 1, row.backup_folder),
            lastBackupAt: instantOrNull(row.last_backup_at),
            lastBackupError: row.last_backup_error,
            onboardedAt: instantOrNull(row.onboarded_at),
            publishing: PublishingSettings.of(
                row.post_every_days,
                row.posts_day_before,
                row.posts_release_day,
                row.posts_day_after,
                PostPlatforms.of(row.post_platforms.split(',')),
                row.shoot_batch,
            ).withEarlierRhythms(
                row.post_rhythm_before === ''
                    ? []
                    : row.post_rhythm_before.split(',').map((entry) => {
                          const [until = '', everyDays = ''] = entry.split(':');
                          return { until: Day.of(until), everyDays: Number(everyDays) };
                      }),
            ),
            artist: ArtistIdentity.of(row.artist_name, row.label_name),
            rhythmSeriesId: row.rhythm_series_id as Id<'Series'> | null,
        });
    }

    save(preferences: Preferences): void {
        const state = preferences.toState();
        this.database.run(
            `UPDATE preferences SET language = :language, appearance = :appearance, backup_enabled = :backupEnabled, backup_folder = :backupFolder,
                last_backup_at = :lastBackupAt, last_backup_error = :lastBackupError, onboarded_at = :onboardedAt,
                post_every_days = :everyDays, posts_day_before = :dayBefore, posts_release_day = :releaseDay, posts_day_after = :dayAfter,
                post_platforms = :platforms, shoot_batch = :shootBatch, post_rhythm_before = :rhythmBefore, artist_name = :artistName, label_name = :labelName,
                rhythm_series_id = :rhythmSeriesId WHERE id = 1`,
            {
                language: state.language,
                appearance: state.appearance,
                backupEnabled: state.backup.enabled ? 1 : 0,
                backupFolder: state.backup.folder,
                lastBackupAt: state.lastBackupAt?.toString() ?? null,
                lastBackupError: state.lastBackupError,
                onboardedAt: state.onboardedAt?.toString() ?? null,
                everyDays: state.publishing.everyDays,
                dayBefore: state.publishing.dayBefore,
                releaseDay: state.publishing.releaseDay,
                dayAfter: state.publishing.dayAfter,
                platforms: state.publishing.platforms.toString(),
                shootBatch: state.publishing.shootBatch,
                rhythmBefore: state.publishing
                    .earlierRhythms()
                    .map((period) => `${period.until.toString()}:${String(period.everyDays)}`)
                    .join(','),
                artistName: state.artist.name,
                labelName: state.artist.label,
                rhythmSeriesId: state.rhythmSeriesId,
            },
        );
    }
}
