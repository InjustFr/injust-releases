import type { SetStageStatusHandler } from '../../../Application/Studio/SetStageStatus/SetStageStatusHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { WORK_STATUSES } from '../../../Domain/Shared/WorkStatus';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, object } from '../Payload';

export const setStageStatusChannel = (handler: SetStageStatusHandler): Channel<'set-stage-status'> =>
    defineChannel({
        name: 'set-stage-status',
        schema: object({ stageId: id(), status: choice(WORK_STATUSES) }),
        run: (input) => handler.handle({ stageId: idOf(input.stageId), status: input.status }),
    });
