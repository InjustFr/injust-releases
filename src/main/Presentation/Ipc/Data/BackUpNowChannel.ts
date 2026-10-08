import type { BackUpNowHandler } from '../../../Application/Data/BackUpNow/BackUpNowHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const backUpNowChannel = (handler: BackUpNowHandler): Channel<'back-up-now'> =>
    defineChannel({ name: 'back-up-now', schema: empty(), notesChange: false, run: () => handler.handle() });
