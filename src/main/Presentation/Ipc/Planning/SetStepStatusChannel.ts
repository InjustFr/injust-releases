import type { SetStepStatusHandler } from '../../../Application/Planning/SetStepStatus/SetStepStatusHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { WORK_STATUSES } from '../../../Domain/Shared/WorkStatus';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, object } from '../Payload';

export const setStepStatusChannel = (handler: SetStepStatusHandler): Channel<'set-step-status'> =>
    defineChannel({
        name: 'set-step-status',
        schema: object({ stepId: id(), status: choice(WORK_STATUSES) }),
        run: (input) => handler.handle({ stepId: idOf(input.stepId), status: input.status }),
    });
