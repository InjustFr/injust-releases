import type { Instant } from '../../Domain/Shared/Instant';

export const BACKUP_QUIET_MS = 10 * 60 * 1000;

export class BackupScheduler {
    private lastChange: Instant | null = null;

    constructor(
        private readonly enabled: () => boolean,
        private lastBackup: Instant | null,
    ) {}

    noteChange(now: Instant): void {
        this.lastChange = now;
    }

    pending(): boolean {
        return this.lastChange !== null && (this.lastBackup === null || this.lastBackup.isBefore(this.lastChange));
    }

    due(now: Instant): boolean {
        return this.enabled() && this.pending() && this.lastChange !== null && now.epochMs() - this.lastChange.epochMs() >= BACKUP_QUIET_MS;
    }

    recorded(at: Instant): void {
        this.lastBackup = at;
    }
}
