import type { ShowPublishingHandler } from '../../../Application/Publishing/ShowPublishing/ShowPublishingHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const showPublishingChannel = (handler: ShowPublishingHandler): Channel<'show-publishing'> =>
    defineChannel({ name: 'show-publishing', schema: empty(), run: () => handler.handle() });
