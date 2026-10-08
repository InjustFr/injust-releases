import type { ShowSessionHandler } from '../../../Application/Preferences/ShowSession/ShowSessionHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showSessionChannel = (handler: ShowSessionHandler): Channel<'show-session'> =>
    defineChannel({ name: 'show-session', schema: empty(), run: () => handler.handle() });
