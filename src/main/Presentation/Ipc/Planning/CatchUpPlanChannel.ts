import type { CatchUpPlanHandler } from '../../../Application/Planning/CatchUpPlan/CatchUpPlanHandler';
import { CATCH_UP_STATUSES } from '../../../Domain/Planning/Plan';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, object } from '../Payload';

export const catchUpPlanChannel = (handler: CatchUpPlanHandler): Channel<'catch-up-plan'> =>
    defineChannel({
        name: 'catch-up-plan',
        schema: object({ releaseId: id(), status: choice(CATCH_UP_STATUSES) }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), status: input.status }),
    });
