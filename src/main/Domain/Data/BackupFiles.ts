import type { Day } from '../Shared/Day';

export const BACKUPS_KEPT = 30;
export const BACKUP_FILE = /^injust-releases-\d{4}-\d{2}-\d{2}\.json$/u;
export const PART_SUFFIX = '.part';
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
