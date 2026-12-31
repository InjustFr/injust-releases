import * as v from 'valibot';
import type { PinPlanStepHandler } from '../../Application/PinPlanStep/PinPlanStepHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const pinPlanStepChannel = (handler: PinPlanStepHandler, show: ShowReleaseHandler): Channel<'pin-plan-step'> =>
    defineChannel({
        name: 'pin-plan-step',
        schema: object({ stepId: id(), on: v.nullable(day()) }),
        run: (input) => show.handle(handler.handle({ stepId: idOf(input.stepId), on: DayParameter.nullable(input.on) })),
    });
