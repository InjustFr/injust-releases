import type { Id } from '../../../Shared/Domain/Id';

export interface DescribeStage {
    readonly stageId: Id<'Stage'>;
    readonly notes: string | null;
}
