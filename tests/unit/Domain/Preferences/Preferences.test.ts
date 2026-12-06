import { describe, expect, it } from 'vitest';
import { ArtistIdentity } from '../../../../src/main/Domain/Preferences/ArtistIdentity';
import { BackupPolicy } from '../../../../src/main/Domain/Preferences/BackupPolicy';
import { BackupNotConfigured } from '../../../../src/main/Domain/Preferences/Exception/BackupNotConfigured';
import { Preferences, type PreferencesState } from '../../../../src/main/Domain/Preferences/Preferences';
import { PublishingSettings } from '../../../../src/main/Domain/Preferences/PublishingSettings';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';

const defaults = (overrides: Partial<PreferencesState> = {}): Preferences =>
    Preferences.restore({
        language: null,
        appearance: 'system',
        backup: BackupPolicy.off(),
        lastBackupAt: null,
        lastBackupError: null,
        onboardedAt: null,
        publishing: PublishingSettings.defaults(),
        artist: ArtistIdentity.none(),
        rhythmSeriesId: null,
        ...overrides,
    });

const NOW = Instant.of('2026-10-08T07:00:00Z');

describe('Preferences', () => {
    it('A1 speaks English, French or follows the system', () => {
        const preferences = defaults();
        expect(preferences.language()).toBeNull();
        preferences.speak('fr');
        expect(preferences.language()).toBe('fr');
        preferences.speak(null);
        expect(preferences.language()).toBeNull();
    });

    it('A2 wears an appearance, matching macOS by default', () => {
        const preferences = defaults();
        expect(preferences.appearance()).toBe('system');
        preferences.wear('dark');
        expect(preferences.appearance()).toBe('dark');
        expect(preferences.toState().appearance).toBe('dark');
    });

    it('B2 refuses to enable backups without a folder', () => {
        const preferences = defaults();
        expect(() => {
            preferences.enableBackup();
        }).toThrow(BackupNotConfigured);
        expect(() => BackupPolicy.of(true, null)).toThrow(BackupNotConfigured);
        expect(() => defaults({ backup: { enabled: true, folder: null } as unknown as BackupPolicy })).toThrow(BackupNotConfigured);
    });

    it('B2 enables backups when a folder is chosen, and keeps the folder when disabled', () => {
        const preferences = defaults();
        preferences.backUpInto('/Users/louis/Nextcloud/Injust/injust-releases-backup');
        expect(preferences.backup()).toEqual(BackupPolicy.of(true, '/Users/louis/Nextcloud/Injust/injust-releases-backup'));
        preferences.disableBackup();
        expect(preferences.backup().enabled).toBe(false);
        expect(preferences.backup().folder).toBe('/Users/louis/Nextcloud/Injust/injust-releases-backup');
        preferences.enableBackup();
        expect(preferences.backup().enabled).toBe(true);
    });

    it('B3 records a backup and a failure, clearing the error on success', () => {
        const preferences = defaults();
        preferences.recordBackupFailure(NOW, `  ${'x'.repeat(600)}  `);
        expect(preferences.lastBackupAt()).toEqual(NOW);
        expect(preferences.lastBackupError()).toHaveLength(500);
        preferences.recordBackup(NOW.plusMs(1000));
        expect(preferences.lastBackupError()).toBeNull();
        expect(preferences.lastBackupAt()?.toString()).toBe('2026-10-08T07:00:01.000Z');
    });

    it('A4 completes onboarding once', () => {
        const preferences = defaults();
        expect(preferences.isOnboarded()).toBe(false);
        preferences.completeOnboarding(NOW);
        preferences.completeOnboarding(NOW.plusMs(5000));
        expect(preferences.isOnboarded()).toBe(true);
        expect(preferences.toState().onboardedAt).toEqual(NOW);
    });

    it('returns a copy of its state', () => {
        const preferences = defaults();
        const state = preferences.toState();
        state.language = 'fr';
        expect(preferences.language()).toBeNull();
    });
});
