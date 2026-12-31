import type { MovePlanStepHandler } from '../../Application/MovePlanStep/MovePlanStepHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const movePlanStepChannel = (handler: MovePlanStepHandler, show: ShowReleaseHandler): Channel<'move-plan-step'> =>
    defineChannel({
        name: 'move-plan-step',
        schema: object({ stepId: id(), deadline: day() }),
        run: (input) => show.handle(handler.handle({ stepId: idOf(input.stepId), deadline: DayParameter.of(input.deadline) })),
    });
