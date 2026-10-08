import type { ShowNextHandler } from '../../../Application/Planning/ShowNext/ShowNextHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showNextChannel = (handler: ShowNextHandler): Channel<'show-next'> =>
    defineChannel({ name: 'show-next', schema: empty(), run: () => handler.handle() });
