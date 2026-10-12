import * as v from 'valibot';
import type { ConfigureTaskSharingHandler } from '../../../Application/Tasks/ConfigureTaskSharing/ConfigureTaskSharingHandler';
import { MOSSYDEW_URL_MAX } from '../../../Domain/Tasks/MossyDewUrl';
import { MOSSYDEW_TOKEN_MAX } from '../../../Domain/Tasks/TaskSharing';
import { TASK_TARGETS } from '../../../Domain/Tasks/TaskTarget';
import type { SecretBox } from '../../Native/SecretBox';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, flag, object, text } from '../Payload';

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
