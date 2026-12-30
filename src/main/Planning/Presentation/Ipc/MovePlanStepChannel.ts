import type { MovePlanStepHandler } from '../../Application/MovePlanStep/MovePlanStepHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const movePlanStepChannel = (handler: MovePlanStepHandler): Channel<'move-plan-step'> =>
    defineChannel({
        name: 'move-plan-step',
        schema: object({ stepId: id(), deadline: day() }),
        run: (input) => handler.handle({ stepId: idOf(input.stepId), deadline: DayParameter.of(input.deadline) }),
    });
