import { Day } from '../../../Domain/Shared/Day';
import { Instant } from '../../../Domain/Shared/Instant';
import { WORK_STATUSES, type WorkStatus } from '../../../Domain/Shared/WorkStatus';

export const RowValues = {
    instantOrNull(value: string | null): Instant | null {
        return value === null ? null : Instant.of(value);
    },

    dayOrNull(value: string | null): Day | null {
        return value === null ? null : Day.of(value);
    },

    oneOf<T extends string>(raw: string, values: readonly T[], what: string): T {
        const value = values.find((candidate) => candidate === raw);
        if (value === undefined) {
            throw new Error(`Unknown ${what} in the database: ${raw}`);
        }
        return value;
    },

    workStatus(raw: string): WorkStatus {
        return RowValues.oneOf(raw, WORK_STATUSES, 'status');
    },
};
