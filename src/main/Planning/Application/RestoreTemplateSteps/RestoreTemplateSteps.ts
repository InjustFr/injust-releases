import type { StepKey } from '../../Domain/Template/StepKey';
import type { Id } from '../../../Shared/Domain/Id';

export interface RestoreTemplateSteps {
    readonly releaseId: Id<'Release'>;
    readonly skip: readonly StepKey[];
}
