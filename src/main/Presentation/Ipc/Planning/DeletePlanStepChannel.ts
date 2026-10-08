import type { DeletePlanStepHandler } from '../../../Application/Planning/DeletePlanStep/DeletePlanStepHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const deletePlanStepChannel = (handler: DeletePlanStepHandler): Channel<'delete-plan-step'> =>
    defineChannel({
        name: 'delete-plan-step',
        schema: object({ stepId: id() }),
        run: (input) => handler.handle({ stepId: idOf(input.stepId) }),
    });
