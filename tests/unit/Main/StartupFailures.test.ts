import { describe, expect, it } from 'vitest';
import { DatabaseDamaged } from '../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Exception/DatabaseDamaged';
import { DatabaseFromNewerApp } from '../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Exception/DatabaseFromNewerApp';
import { MigrationBrokeIntegrity } from '../../../src/main/Shared/Infrastructure/Persistence/Sqlite/Exception/MigrationBrokeIntegrity';
import en from '../../../src/main/Shared/Presentation/Window/i18n/en.json';
import { startupFailureOf } from '../../../src/main/StartupFailures';

describe('startup failures (B1, B6)', () => {
    it('offers Restore only for a database that failed its checks', () => {
        expect(startupFailureOf(new DatabaseFromNewerApp(3, 2))).toBe('newer');
        expect(startupFailureOf(new DatabaseDamaged(['*** in database main ***']))).toBe('damaged');
        expect(startupFailureOf(new MigrationBrokeIntegrity([{ table: 'stages' }]))).toBe('damaged');
    });

    it('reports any other failure as a start failure, never as a damaged database', () => {
        const noSpace = Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
        for (const error of [noSpace, new TypeError('wiring'), new Error('no such table: nope'), 'thrown text']) {
            expect(startupFailureOf(error)).toBe('failed');
        }
        expect(en.startup.failed.detail).not.toMatch(/integrity|restore your data/iu);
    });
});
