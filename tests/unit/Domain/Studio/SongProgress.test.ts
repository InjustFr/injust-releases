import { describe, expect, it } from 'vitest';
import type { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { SongProgress } from '../../../../src/main/Domain/Studio/SongProgress';

const progress = (...statuses: WorkStatus[]): number => SongProgress.of(statuses.map((status) => ({ status: () => status })));
const repeat = (count: number, status: WorkStatus): WorkStatus[] => Array.from({ length: count }, () => status);

describe('SongProgress', () => {
    it('G4 is 0 without stages', () => {
        expect(progress()).toBe(0);
    });

    it('G4 is 100 when every stage is skipped', () => {
        expect(progress('skipped', 'skipped')).toBe(100);
    });

    it('G4 counts done stages and half of the stages in progress, rounded down', () => {
        expect(progress('done', 'todo', 'todo', 'todo')).toBe(25);
        expect(progress('done', 'in_progress', 'todo', 'todo')).toBe(37);
        expect(progress(...repeat(12, 'done'), 'skipped')).toBe(100);
        expect(progress(...repeat(11, 'done'), 'in_progress', 'todo')).toBe(88);
        expect(progress('in_progress', ...repeat(12, 'todo'))).toBe(3);
        expect(progress('done', 'skipped', 'todo')).toBe(50);
        expect(progress(...repeat(13, 'todo'))).toBe(0);
    });
});
