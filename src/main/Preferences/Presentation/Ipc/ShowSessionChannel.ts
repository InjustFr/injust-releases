import type { ShowSessionHandler } from '../../Application/ShowSession/ShowSessionHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showSessionChannel = (handler: ShowSessionHandler): Channel<'show-session'> =>
    defineChannel({ name: 'show-session', schema: empty(), run: () => handler.handle() });
