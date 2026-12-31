import type { Id } from '../../../Shared/Domain/Id';
import type { WorkStatus } from '../../../Shared/Domain/WorkStatus';

export interface AddStage {
    readonly songId: Id<'Song'>;
    readonly title: string;
    readonly position: number | null;
    readonly status: WorkStatus;
    readonly notes: string | null;
}
