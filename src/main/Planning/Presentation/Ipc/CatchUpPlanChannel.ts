import type { CatchUpPlanHandler } from '../../Application/CatchUpPlan/CatchUpPlanHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { CATCH_UP_STATUSES } from '../../Domain/Plan';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const catchUpPlanChannel = (handler: CatchUpPlanHandler, show: ShowReleaseHandler): Channel<'catch-up-plan'> =>
    defineChannel({
        name: 'catch-up-plan',
        schema: object({ releaseId: id(), status: choice(CATCH_UP_STATUSES) }),
        run: (input) => {
            handler.handle({ releaseId: idOf(input.releaseId), status: input.status });
            return show.handle(idOf(input.releaseId));
        },
    });
