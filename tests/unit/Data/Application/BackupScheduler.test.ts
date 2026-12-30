import { describe, expect, it } from 'vitest';
import { BACKUP_QUIET_MS, BackupScheduler } from '../../../../src/main/Data/Application/BackupScheduler';
import { Instant } from '../../../../src/main/Shared/Domain/Instant';

const T0 = Instant.of('2026-10-08T07:00:00Z');

describe('BackupScheduler', () => {
    it('has nothing pending until something changes', () => {
        const scheduler = new BackupScheduler(() => true, null);
        expect(scheduler.pending()).toBe(false);
        expect(scheduler.due(T0.plusMs(BACKUP_QUIET_MS * 10))).toBe(false);
    });

    it('is due 10 minutes after the last change, when backups are enabled', () => {
        const scheduler = new BackupScheduler(() => true, null);
        scheduler.noteChange(T0);
        expect(scheduler.pending()).toBe(true);
        expect(scheduler.due(T0.plusMs(BACKUP_QUIET_MS - 1))).toBe(false);
        expect(scheduler.due(T0.plusMs(BACKUP_QUIET_MS))).toBe(true);
        scheduler.noteChange(T0.plusMs(BACKUP_QUIET_MS));
        expect(scheduler.due(T0.plusMs(BACKUP_QUIET_MS + 1))).toBe(false);
    });

    it('is never due when backups are disabled', () => {
        const scheduler = new BackupScheduler(() => false, null);
        scheduler.noteChange(T0);
        expect(scheduler.pending()).toBe(true);
        expect(scheduler.due(T0.plusMs(BACKUP_QUIET_MS * 2))).toBe(false);
    });

    it('stops being pending once a backup is recorded after the last change', () => {
        const scheduler = new BackupScheduler(() => true, T0);
        scheduler.noteChange(T0.plusMs(1));
        scheduler.recorded(T0.plusMs(2));
        expect(scheduler.pending()).toBe(false);
        scheduler.noteChange(T0.plusMs(3));
        expect(scheduler.pending()).toBe(true);
    });
});
