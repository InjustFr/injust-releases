import type { RestoreTemplateStepsHandler } from '../../../Application/Planning/RestoreTemplateSteps/RestoreTemplateStepsHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const restoreTemplateStepsChannel = (handler: RestoreTemplateStepsHandler): Channel<'restore-template-steps'> =>
    defineChannel({
        name: 'restore-template-steps',
        schema: object({ releaseId: id() }),
        run: (input) => handler.handle({ releaseId: idOf(input.releaseId) }),
    });
