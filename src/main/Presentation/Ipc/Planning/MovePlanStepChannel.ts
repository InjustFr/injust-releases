import type { MovePlanStepHandler } from '../../../Application/Planning/MovePlanStep/MovePlanStepHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const movePlanStepChannel = (handler: MovePlanStepHandler): Channel<'move-plan-step'> =>
    defineChannel({
        name: 'move-plan-step',
        schema: object({ stepId: id(), deadline: day() }),
        run: (input) => handler.handle({ stepId: idOf(input.stepId), deadline: DayParameter.of(input.deadline) }),
    });
