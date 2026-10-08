import { describe, expect, it } from 'vitest';
import { idOf, isId, newId, ULID_PATTERN } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatuses } from '../../../../src/main/Domain/Shared/WorkStatus';

describe('Id', () => {
    it('creates monotonic uppercase ULIDs', () => {
        const ids = Array.from({ length: 50 }, () => newId<'Song'>());
        expect(ids.every((id) => ULID_PATTERN.test(id))).toBe(true);
        expect([...ids].sort()).toEqual(ids);
        expect(new Set(ids).size).toBe(50);
    });

    it('validates raw ids', () => {
        expect(isId('01J9ZQ3W4X5Y6Z7A8B9C0D1E2F')).toBe(true);
        expect(isId('01j9zq3w4x5y6z7a8b9c0d1e2f')).toBe(false);
        expect(isId('01J9ZQ3W4X5Y6Z7A8B9C0D1E2')).toBe(false);
        expect(isId('01J9ZQ3W4X5Y6Z7A8B9C0D1E2U')).toBe(false);
        expect(() => idOf('nope')).toThrow(RangeError);
    });
});

describe('Instant', () => {
    it('prints ISO UTC with milliseconds', () => {
        expect(Instant.of('2026-10-08T09:00:00+02:00').toString()).toBe('2026-10-08T07:00:00.000Z');
        expect(Instant.ofEpochMs(0).toString()).toBe('1970-01-01T00:00:00.000Z');
    });

    it('refuses what is not an instant', () => {
        expect(() => Instant.of('tomorrow')).toThrow(RangeError);
    });

    it('compares and moves', () => {
        const start = Instant.of('2026-10-08T07:00:00Z');
        expect(start.plusMs(1000).toString()).toBe('2026-10-08T07:00:01.000Z');
        expect(start.isBefore(start.plusMs(1))).toBe(true);
        expect(start.equals(Instant.of('2026-10-08T09:00:00+02:00'))).toBe(true);
    });
});

describe('WorkStatus', () => {
    it('splits open and closed statuses', () => {
        expect(WorkStatuses.isOpen('todo')).toBe(true);
        expect(WorkStatuses.isOpen('in_progress')).toBe(true);
        expect(WorkStatuses.isClosed('done')).toBe(true);
        expect(WorkStatuses.isClosed('skipped')).toBe(true);
        expect(WorkStatuses.isOpen('done')).toBe(false);
    });
});
