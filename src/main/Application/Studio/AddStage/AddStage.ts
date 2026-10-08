import type { Id } from '../../../Domain/Shared/Id';
import type { WorkStatus } from '../../../Domain/Shared/WorkStatus';

export interface AddStage {
    readonly songId: Id<'Song'>;
    readonly title: string;
    readonly position: number | null;
    readonly status: WorkStatus;
    readonly notes: string | null;
}
