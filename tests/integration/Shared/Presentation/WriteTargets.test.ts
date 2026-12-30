import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TestKernel } from '../../../support/TestKernel';

describe('no channel accepts a path the app writes to (F1, §5.9)', () => {
    let app: TestKernel;

    beforeEach(() => {
        app = TestKernel.boot();
    });

    afterEach(() => {
        app.close();
    });

    it.each(['export-data', 'choose-backup-folder', 'restore-from-export', 'save-release-sheet'] as const)(
        '%s refuses a path in its payload',
        async (channel) => {
            const target = app.dir.join('master.wav');
            writeFileSync(target, 'precious master');
            const before = statSync(target).mtimeMs;
            const base = channel === 'save-release-sheet' ? { releaseId: '01J9ZQ3W4X5Y6Z7A8B9C0D1E2F' } : {};
            for (const payload of [
                { ...base, path: target },
                { ...base, folder: target },
                { ...base, file: target },
            ]) {
                expect(await app.invoke(channel, payload)).toMatchObject({
                    ok: false,
                    error: { type: 'validation', violations: [{ key: 'unexpected_field' }] },
                });
            }
            expect(readFileSync(target, 'utf8')).toBe('precious master');
            expect(statSync(target).mtimeMs).toBe(before);
            expect(app.native.dialogs.opened).toEqual([]);
            expect(app.native.dialogs.saved).toEqual([]);
        },
    );
});
