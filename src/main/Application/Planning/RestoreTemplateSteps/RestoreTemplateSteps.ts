import type { Id } from '../../../Domain/Shared/Id';

export interface RestoreTemplateSteps {
    readonly releaseId: Id<'Release'>;
}
