import type { Day } from '../../Shared/Domain/Day';

export const BACKUPS_KEPT = 30;
export const BACKUP_FILE = /^injust-releases-\d{4}-\d{2}-\d{2}\.json$/u;
export const PART_SUFFIX = '.part';
export const BACKUP_PART = /^\.injust-releases-\d{4}-\d{2}-\d{2}\.json\.[0-9a-f-]{36}\.part$/u;
export const JSON_EXTENSION = '.json';

export const BackupFiles = {
    name(day: Day): string {
        return `injust-releases-${day.toString()}${JSON_EXTENSION}`;
    },

    exportName(day: Day): string {
        return `injust-releases-export-${day.toString()}${JSON_EXTENSION}`;
    },

    isBackup(name: string): boolean {
        return BACKUP_FILE.test(name);
    },

    partName(name: string, token: string): string {
        return `.${name}.${token}${PART_SUFFIX}`;
    },

    isBackupPart(name: string): boolean {
        return BACKUP_PART.test(name);
    },

    withJsonExtension(path: string): string {
        return path.toLowerCase().endsWith(JSON_EXTENSION) ? path : `${path}${JSON_EXTENSION}`;
    },

    toPrune(names: readonly string[], kept: number = BACKUPS_KEPT): string[] {
        return names
            .filter((name) => BackupFiles.isBackup(name))
            .sort()
            .reverse()
            .slice(kept);
    },
};
