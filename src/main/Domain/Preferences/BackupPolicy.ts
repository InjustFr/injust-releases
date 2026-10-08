import { BackupNotConfigured } from './Exception/BackupNotConfigured';

export class BackupPolicy {
    private constructor(
        readonly enabled: boolean,
        readonly folder: string | null,
    ) {}

    static of(enabled: boolean, folder: string | null): BackupPolicy {
        if (enabled && folder === null) {
            throw new BackupNotConfigured();
        }
        return new BackupPolicy(enabled, folder);
    }

    static off(): BackupPolicy {
        return new BackupPolicy(false, null);
    }

    into(folder: string): BackupPolicy {
        return new BackupPolicy(true, folder);
    }

    enabledAgain(): BackupPolicy {
        return BackupPolicy.of(true, this.folder);
    }

    disabled(): BackupPolicy {
        return new BackupPolicy(false, this.folder);
    }

    equals(other: BackupPolicy): boolean {
        return this.enabled === other.enabled && this.folder === other.folder;
    }
}
