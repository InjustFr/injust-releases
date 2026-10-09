import type { ConfigureTaskSharingHandler } from '../../../Application/Tasks/ConfigureTaskSharing/ConfigureTaskSharingHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { flag, object } from '../Payload';

export const configureTaskSharingChannel = (handler: ConfigureTaskSharingHandler): Channel<'configure-task-sharing'> =>
    defineChannel({
        name: 'configure-task-sharing',
        schema: object({ enabled: flag() }),
        run: (input) => handler.handle({ enabled: input.enabled }),
        notesChange: false,
    });
