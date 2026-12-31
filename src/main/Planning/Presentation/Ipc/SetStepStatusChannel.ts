import type { SetStepStatusHandler } from '../../Application/SetStepStatus/SetStepStatusHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { WORK_STATUSES } from '../../../Shared/Domain/WorkStatus';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const setStepStatusChannel = (handler: SetStepStatusHandler, show: ShowReleaseHandler): Channel<'set-step-status'> =>
    defineChannel({
        name: 'set-step-status',
        schema: object({ stepId: id(), status: choice(WORK_STATUSES) }),
        run: (input) => show.handle(handler.handle({ stepId: idOf(input.stepId), status: input.status })),
    });
