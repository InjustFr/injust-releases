import * as v from 'valibot';
import type { PinPlanStepHandler } from '../../../Application/Planning/PinPlanStep/PinPlanStepHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const pinPlanStepChannel = (handler: PinPlanStepHandler): Channel<'pin-plan-step'> =>
    defineChannel({
        name: 'pin-plan-step',
        schema: object({ stepId: id(), on: v.nullable(day()) }),
        run: (input) => handler.handle({ stepId: idOf(input.stepId), on: DayParameter.nullable(input.on) }),
    });
