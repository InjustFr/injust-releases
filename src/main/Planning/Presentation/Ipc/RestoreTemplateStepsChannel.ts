import * as v from 'valibot';
import type { RestoreTemplateStepsHandler } from '../../Application/RestoreTemplateSteps/RestoreTemplateStepsHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { STEP_KEYS } from '../../Domain/Template/StepKey';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const restoreTemplateStepsChannel = (
    handler: RestoreTemplateStepsHandler,
    show: ShowReleaseHandler,
): Channel<'restore-template-steps'> =>
    defineChannel({
        name: 'restore-template-steps',
        schema: object({ releaseId: id(), skip: v.optional(list(choice(STEP_KEYS), STEP_KEYS.length), []) }),
        run: (input) => {
            handler.handle({ releaseId: idOf(input.releaseId), skip: input.skip });
            return show.handle(idOf(input.releaseId));
        },
    });
