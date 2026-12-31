import type { DeletePlanStepHandler } from '../../Application/DeletePlanStep/DeletePlanStepHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const deletePlanStepChannel = (handler: DeletePlanStepHandler, show: ShowReleaseHandler): Channel<'delete-plan-step'> =>
    defineChannel({
        name: 'delete-plan-step',
        schema: object({ stepId: id() }),
        run: (input) => show.handle(handler.handle({ stepId: idOf(input.stepId) })),
    });
