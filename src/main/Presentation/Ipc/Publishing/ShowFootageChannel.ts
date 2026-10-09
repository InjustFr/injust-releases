import type { ShowFootageHandler } from '../../../Application/Publishing/ShowFootage/ShowFootageHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showFootageChannel = (handler: ShowFootageHandler): Channel<'show-footage'> =>
    defineChannel({ name: 'show-footage', schema: empty(), run: () => handler.handle() });
