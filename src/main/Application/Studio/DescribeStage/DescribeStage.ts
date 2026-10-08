import type { Id } from '../../../Domain/Shared/Id';

export interface DescribeStage {
    readonly stageId: Id<'Stage'>;
    readonly notes: string | null;
}
