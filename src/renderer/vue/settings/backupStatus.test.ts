import { describe, expect, it } from 'vitest';
import { backupErrorText } from './backupStatus';

const translator = {
    te: (key: string) => key === 'errors.data.backup_folder_unavailable',
    t: (key: string, params?: Record<string, unknown>) => `${key}(${String(params?.['folder'])})`,
};

describe('backup status', () => {
    it('translates a recorded error key, naming the backup folder', () => {
        expect(backupErrorText('data.backup_folder_unavailable', 'Nextcloud › Backups', translator)).toBe(
            'errors.data.backup_folder_unavailable(Nextcloud › Backups)',
        );
    });

    it('shows any other recorded message as it is', () => {
        expect(backupErrorText('ENOSPC: no space left on device', 'Backups', translator)).toBe('ENOSPC: no space left on device');
    });
});
