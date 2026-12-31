import type { ShowNextHandler } from '../../Application/ShowNext/ShowNextHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showNextChannel = (handler: ShowNextHandler): Channel<'show-next'> =>
    defineChannel({ name: 'show-next', schema: empty(), run: () => handler.handle() });
