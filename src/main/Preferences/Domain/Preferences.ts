import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import type { Instant } from '../../Shared/Domain/Instant';
import type { Appearance } from './Appearance';
import type { ArtistIdentity } from './ArtistIdentity';
import { BackupPolicy } from './BackupPolicy';
import type { Language } from './Language';
import type { PublishingSettings } from './PublishingSettings';

export const BACKUP_ERROR_MAX = 500;

export interface PreferencesState {
    language: Language | null;
    appearance: Appearance;
    backup: BackupPolicy;
    lastBackupAt: Instant | null;
    lastBackupError: string | null;
    onboardedAt: Instant | null;
    publishing: PublishingSettings;
    artist: ArtistIdentity;
    rhythmSeriesId: Id<'Series'> | null;
}

export class Preferences {
    private constructor(private state: PreferencesState) {}

    static restore(state: PreferencesState): Preferences {
        return new Preferences({ ...state, backup: BackupPolicy.of(state.backup.enabled, state.backup.folder) });
    }

    toState(): PreferencesState {
        return { ...this.state };
    }

    language(): Language | null {
        return this.state.language;
    }

    appearance(): Appearance {
        return this.state.appearance;
    }

    backup(): BackupPolicy {
        return this.state.backup;
    }

    lastBackupAt(): Instant | null {
        return this.state.lastBackupAt;
    }

    lastBackupError(): string | null {
        return this.state.lastBackupError;
    }

    publishing(): PublishingSettings {
        return this.state.publishing;
    }

    artist(): ArtistIdentity {
        return this.state.artist;
    }

    rhythmSeriesId(): Id<'Series'> | null {
        return this.state.rhythmSeriesId;
    }

    isOnboarded(): boolean {
        return this.state.onboardedAt !== null;
    }

    speak(language: Language | null): void {
        this.state = { ...this.state, language };
    }

    wear(appearance: Appearance): void {
        this.state = { ...this.state, appearance };
    }

    backUpInto(folder: string): void {
        this.state = { ...this.state, backup: this.state.backup.into(folder) };
    }

    enableBackup(): void {
        this.state = { ...this.state, backup: this.state.backup.enabledAgain() };
    }

    disableBackup(): void {
        this.state = { ...this.state, backup: this.state.backup.disabled() };
    }

    recordBackup(at: Instant): void {
        this.state = { ...this.state, lastBackupAt: at, lastBackupError: null };
    }

    recordBackupFailure(at: Instant, message: string): void {
        this.state = { ...this.state, lastBackupAt: at, lastBackupError: Array.from(message.trim()).slice(0, BACKUP_ERROR_MAX).join('') };
    }

    publishWith(settings: PublishingSettings, today: Day): void {
        this.state = { ...this.state, publishing: this.state.publishing.changedOn(today, settings) };
    }

    feedRhythm(seriesId: Id<'Series'> | null): void {
        this.state = { ...this.state, rhythmSeriesId: seriesId };
    }

    nameArtist(identity: ArtistIdentity): void {
        this.state = { ...this.state, artist: identity };
    }

    completeOnboarding(now: Instant): void {
        if (this.state.onboardedAt === null) {
            this.state = { ...this.state, onboardedAt: now };
        }
    }
}
