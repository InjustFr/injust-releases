import { describe, expect, it } from 'vitest';
import { backupErrorText } from './backupStatus';

const translator = {
    te: (key: string) => ['errors.data.backup_folder_unavailable', 'errors.shared.unexpected'].includes(key),
    t: (key: string, params?: Record<string, unknown>) => `${key}(${String(params?.['folder'])})`,
    day: (iso: string) => iso,
};

describe('backup status', () => {
    it('translates a recorded error key, naming the backup folder', () => {
        expect(backupErrorText('data.backup_folder_unavailable', 'Nextcloud › Backups', translator)).toBe(
            'errors.data.backup_folder_unavailable(Nextcloud › Backups)',
        );
    });

    it('shows the unexpected error for anything else, never a raw system message', () => {
        expect(backupErrorText('shared.unexpected', 'Backups', translator)).toBe('errors.shared.unexpected(Backups)');
        expect(backupErrorText('ENOSPC: no space left on device', 'Backups', translator)).toBe('errors.shared.unexpected(undefined)');
    });
});
