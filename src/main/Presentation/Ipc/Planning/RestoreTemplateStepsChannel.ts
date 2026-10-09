import * as v from 'valibot';
import type { RestoreTemplateStepsHandler } from '../../../Application/Planning/RestoreTemplateSteps/RestoreTemplateStepsHandler';
import { STEP_KEYS } from '../../../Domain/Planning/Template/StepKey';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, list, object } from '../Payload';

export const restoreTemplateStepsChannel = (handler: RestoreTemplateStepsHandler): Channel<'restore-template-steps'> =>
    defineChannel({
        name: 'restore-template-steps',
        schema: object({ releaseId: id(), skip: v.optional(list(choice(STEP_KEYS), STEP_KEYS.length), []) }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId), skip: input.skip }),
    });
