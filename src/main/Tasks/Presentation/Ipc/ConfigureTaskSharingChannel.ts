import * as v from 'valibot';
import type { ConfigureTaskSharingHandler } from '../../Application/ConfigureTaskSharing/ConfigureTaskSharingHandler';
import { MOSSYDEW_URL_MAX } from '../../Domain/MossyDewUrl';
import { MOSSYDEW_TOKEN_MAX } from '../../Domain/TaskSharing';
import { TASK_TARGETS } from '../../Domain/TaskTarget';
import type { SecretBox } from '../../../Shared/Presentation/Native/SecretBox';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, flag, object, text } from '../../../Shared/Presentation/Ipc/Payload';

export const configureTaskSharingChannel = (handler: ConfigureTaskSharingHandler, secrets: SecretBox): Channel<'configure-task-sharing'> =>
    defineChannel({
        name: 'configure-task-sharing',
        schema: object({
            enabled: flag(),
            target: v.optional(choice(TASK_TARGETS)),
            url: v.optional(text(MOSSYDEW_URL_MAX)),
            token: v.optional(text(MOSSYDEW_TOKEN_MAX)),
        }),
        run: (input) =>
            handler.handle({
                enabled: input.enabled,
                target: input.target ?? null,
                url: input.url === undefined || input.url === '' ? null : input.url,
                sealedToken: input.token === undefined || input.token === '' ? null : secrets.seal(input.token),
            }),
        notesChange: false,
    });
