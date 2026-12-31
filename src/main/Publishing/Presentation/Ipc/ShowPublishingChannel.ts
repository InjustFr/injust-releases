import type { ShowPublishingHandler } from '../../Application/ShowPublishing/ShowPublishingHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const showPublishingChannel = (handler: ShowPublishingHandler): Channel<'show-publishing'> =>
    defineChannel({ name: 'show-publishing', schema: empty(), run: () => handler.handle() });
