import type { TaskSharing } from './TaskSharing';

export interface TaskSharingRepository {
    find(): TaskSharing | null;
    save(sharing: TaskSharing): void;
}
