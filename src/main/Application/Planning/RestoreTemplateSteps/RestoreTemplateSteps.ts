import type { StepKey } from '../../../Domain/Planning/Template/StepKey';
import type { Id } from '../../../Domain/Shared/Id';

export interface RestoreTemplateSteps {
    readonly releaseId: Id<'Release'>;
    readonly skip: readonly StepKey[];
}
