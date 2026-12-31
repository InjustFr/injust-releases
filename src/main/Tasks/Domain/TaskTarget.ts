export const TaskTarget = {
    SuperProductivity: 'super_productivity',
    MossyDew: 'mossydew',
} as const;
export type TaskTarget = (typeof TaskTarget)[keyof typeof TaskTarget];

export const TASK_TARGETS: readonly TaskTarget[] = Object.values(TaskTarget);
