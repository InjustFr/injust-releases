import type { DeletePlanStepHandler } from '../../Application/DeletePlanStep/DeletePlanStepHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const deletePlanStepChannel = (handler: DeletePlanStepHandler): Channel<'delete-plan-step'> =>
    defineChannel({
        name: 'delete-plan-step',
        schema: object({ stepId: id() }),
        run: (input) => handler.handle({ stepId: idOf(input.stepId) }),
    });
