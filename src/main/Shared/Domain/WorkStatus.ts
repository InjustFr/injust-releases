export const WorkStatus = {
    Todo: 'todo',
    InProgress: 'in_progress',
    Done: 'done',
    Skipped: 'skipped',
} as const;
export type WorkStatus = (typeof WorkStatus)[keyof typeof WorkStatus];

export const WORK_STATUSES: readonly WorkStatus[] = Object.values(WorkStatus);

export const WorkStatuses = {
    isOpen(status: WorkStatus): boolean {
        return status === WorkStatus.Todo || status === WorkStatus.InProgress;
    },
    isClosed(status: WorkStatus): boolean {
        return status === WorkStatus.Done || status === WorkStatus.Skipped;
    },
};
