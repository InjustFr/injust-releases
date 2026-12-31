import type { BackupReportView } from '../../../../contract/views';
import { BACKUPS_KEPT, BackupFiles } from '../../Domain/BackupFiles';
import { LibraryPath } from '../../../Library/Domain/LibraryPath';
import { BackupFolderUnavailable } from '../../../Preferences/Domain/Exception/BackupFolderUnavailable';
import { BackupNotConfigured } from '../../../Preferences/Domain/Exception/BackupNotConfigured';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import { DomainException } from '../../../Shared/Domain/Exception/DomainException';
import type { Instant } from '../../../Shared/Domain/Instant';
import type { Logger } from '../../../Shared/Application/Logger';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { BackupScheduler } from '../BackupScheduler';
import type { BackupStore } from '../BackupStore';
import type { DataDump } from '../DataDump';

export interface BackupAttempt {
    readonly at: Instant;
    readonly error: string | null;
}

export const UNEXPECTED_BACKUP_ERROR = 'shared.unexpected';

const keyOf = (error: unknown): string => (error instanceof DomainException ? error.key : UNEXPECTED_BACKUP_ERROR);

export class BackUpNowHandler {
    constructor(
        private readonly preferences: PreferencesRepository,
        private readonly store: BackupStore,
        private readonly dump: DataDump,
        private readonly scheduler: BackupScheduler,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly appVersion: string,
        private readonly home: string,
        private readonly logger: Logger,
    ) {}

    handle(): BackupReportView {
        return this.backUp();
    }

    attempt(): BackupAttempt {
        const now = this.today.now();
        try {
            this.backUp();
            return { at: now, error: null };
        } catch (error) {
            return { at: now, error: keyOf(error) };
        }
    }

    private backUp(): BackupReportView {
        const backup = this.preferences.get().backup();
        if (!backup.enabled || backup.folder === null) {
            throw new BackupNotConfigured();
        }
        const now = this.today.now();
        try {
            if (!this.store.writable(backup.folder)) {
                throw new BackupFolderUnavailable(LibraryPath.display(backup.folder, this.home));
            }
            const dump = this.dump.export(this.appVersion, now);
            const file = this.store.write(backup.folder, BackupFiles.name(this.today.date()), dump.json);
            const pruned = this.store.prune(backup.folder, BACKUPS_KEPT);
            this.record(now, null);
            return { file, at: now.toString(), pruned };
        } catch (error) {
            if (!(error instanceof DomainException)) {
                this.logger.error('Backup failed', error);
            }
            this.record(now, keyOf(error));
            throw error;
        }
    }

    private record(at: Instant, error: string | null): void {
        this.transaction.run(() => {
            const preferences = this.preferences.get();
            if (error === null) {
                preferences.recordBackup(at);
            } else {
                preferences.recordBackupFailure(at, error);
            }
            this.preferences.save(preferences);
        });
        this.scheduler.recorded(at);
    }
}
