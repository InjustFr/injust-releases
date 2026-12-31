import type { ShowFootageHandler } from '../../Application/ShowFootage/ShowFootageHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showFootageChannel = (handler: ShowFootageHandler): Channel<'show-footage'> =>
    defineChannel({ name: 'show-footage', schema: empty(), run: () => handler.handle() });
