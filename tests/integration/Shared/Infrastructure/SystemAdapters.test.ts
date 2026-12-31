import { existsSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { SP_JOURNAL_FILE } from '../../../../src/contract/taskFeed';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FileLogger, LOG_FILES_KEPT } from '../../../../src/main/Shared/Infrastructure/System/FileLogger';
import { JOURNAL_MAX_BYTES, NodeJournalReader } from '../../../../src/main/Tasks/Infrastructure/System/NodeJournalReader';
import { JsonDialogFolderStore } from '../../../../src/main/Shared/Infrastructure/System/JsonDialogFolderStore';
import { JsonWindowStateStore } from '../../../../src/main/Shared/Infrastructure/System/JsonWindowStateStore';
import { OffsetClock } from '../../../../src/main/Shared/Infrastructure/System/OffsetClock';
import { SystemClock } from '../../../../src/main/Shared/Infrastructure/System/SystemClock';
import { createTempDir, type TempDir } from '../../../support/TempDir';

describe('system adapters', () => {
    let dir: TempDir;

    beforeEach(() => {
        dir = createTempDir();
    });

    afterEach(() => {
        dir.dispose();
    });

    it('reads the journal once per change, and never through a symlink or past the cap', async () => {
        const reader = new NodeJournalReader(dir.path);
        expect(await reader.read()).toEqual({ type: 'missing' });
        writeFileSync(dir.join(SP_JOURNAL_FILE), '{"v":1}');
        expect(await reader.read()).toEqual({ type: 'read', text: '{"v":1}' });
        expect(await reader.read()).toEqual({ type: 'unchanged' });
        writeFileSync(dir.join(SP_JOURNAL_FILE), 'x'.repeat(JOURNAL_MAX_BYTES + 1));
        expect(await reader.read()).toEqual({ type: 'missing' });
        const elsewhere = createTempDir();
        try {
            writeFileSync(elsewhere.join('big.json'), '{"v":2}');
            const linked = new NodeJournalReader(elsewhere.path);
            symlinkSync(elsewhere.join('big.json'), elsewhere.join(SP_JOURNAL_FILE));
            expect(await linked.read()).toEqual({ type: 'missing' });
        } finally {
            elsewhere.dispose();
        }
    });

    it('logs to main.log and rotates, keeping 3 files', () => {
        const logger = new FileLogger(dir.join('logs'), 200);
        for (let index = 0; index < 30; index += 1) {
            logger.info(`line ${String(index)} ${'x'.repeat(40)}`);
        }
        logger.error('Channel x failed', new Error('boom'));
        expect(readFileSync(dir.join('logs', 'main.log'), 'utf8')).toContain('Error: boom');
        expect(existsSync(dir.join('logs', 'main.1.log'))).toBe(true);
        expect(existsSync(dir.join('logs', 'main.2.log'))).toBe(true);
        expect(existsSync(dir.join('logs', `main.${String(LOG_FILES_KEPT)}.log`))).toBe(false);
    });

    it('stores the window bounds as JSON and ignores a broken file', () => {
        const store = new JsonWindowStateStore(dir.join('window-state.json'));
        expect(store.load()).toBeNull();
        store.save({ x: 10, y: 20, width: 1280, height: 820 });
        expect(store.load()).toEqual({ x: 10, y: 20, width: 1280, height: 820 });
        writeFileSync(dir.join('window-state.json'), '{"x": "left"}');
        expect(store.load()).toBeNull();
    });

    it('stores the last folder of each file dialog as JSON and ignores a broken file', () => {
        const store = new JsonDialogFolderStore(dir.join('dialog-folders.json'));
        expect(store.load()).toEqual({});
        store.save({ 'link-files': '/Users/louis/Music/Injust' });
        expect(store.load()).toEqual({ 'link-files': '/Users/louis/Music/Injust' });
        writeFileSync(dir.join('dialog-folders.json'), '{"link-files": 3, "stats-files": "/tmp"}');
        expect(store.load()).toEqual({ 'stats-files': '/tmp' });
        writeFileSync(dir.join('dialog-folders.json'), '[');
        expect(store.load()).toEqual({});
    });

    it('reads the system clock and an offset clock in the system zone', () => {
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        expect(new SystemClock().zone()).toBe(zone);
        const before = Date.now();
        expect(Math.abs(new SystemClock().now().epochMs() - before)).toBeLessThan(1000);
        const offset = new OffsetClock('2026-10-08T09:00:00+02:00');
        expect(Math.abs(offset.now().epochMs() - Date.parse('2026-10-08T07:00:00Z'))).toBeLessThan(1000);
        expect(offset.zone()).toBe(zone);
    });
});
