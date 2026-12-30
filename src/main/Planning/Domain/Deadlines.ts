import type { Day } from '../../Shared/Domain/Day';
import { WorkStatuses, type WorkStatus } from '../../Shared/Domain/WorkStatus';

export const DUE_SOON_DAYS = 7;

export const Deadlines = {
    isOverdue(status: WorkStatus, deadline: Day | null, today: Day): boolean {
        return WorkStatuses.isOpen(status) && deadline?.isBefore(today) === true;
    },

    isDueSoon(status: WorkStatus, deadline: Day | null, today: Day): boolean {
        return (
            WorkStatuses.isOpen(status) && deadline !== null && !deadline.isBefore(today) && !deadline.isAfter(today.plus(DUE_SOON_DAYS))
        );
    },
};
