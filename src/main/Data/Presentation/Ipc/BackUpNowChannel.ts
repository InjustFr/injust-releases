import type { BackUpNowHandler } from '../../Application/BackUpNow/BackUpNowHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const backUpNowChannel = (handler: BackUpNowHandler): Channel<'back-up-now'> =>
    defineChannel({ name: 'back-up-now', schema: empty(), notesChange: false, run: () => handler.handle() });
