import { describe, expect, it } from 'vitest';
import { missing } from '../../../support/FileSystemConditions';

describe('file system conditions', () => {
    it('are all met on macOS, so that no test is skipped there', ({ skip }) => {
        skip(process.platform !== 'darwin', 'only macOS must meet every condition');
        expect(
            Object.values(missing)
                .filter(([isMissing]) => isMissing)
                .map(([, condition]) => condition),
        ).toEqual([]);
    });
});
