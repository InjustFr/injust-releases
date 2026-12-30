import { WorkStatus } from '../../Shared/Domain/WorkStatus';

export interface HasStatus {
    status(): WorkStatus;
}

export const SongProgress = {
    of(stages: readonly HasStatus[]): number {
        if (stages.length === 0) {
            return 0;
        }
        const count = (status: WorkStatus): number => stages.filter((stage) => stage.status() === status).length;
        const counted = stages.length - count(WorkStatus.Skipped);
        if (counted === 0) {
            return 100;
        }
        return Math.floor(((2 * count(WorkStatus.Done) + count(WorkStatus.InProgress)) * 50) / counted);
    },
};
