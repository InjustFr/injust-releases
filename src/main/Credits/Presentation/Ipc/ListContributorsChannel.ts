import type { ListContributorsHandler } from '../../Application/ListContributors/ListContributorsHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const listContributorsChannel = (handler: ListContributorsHandler): Channel<'list-contributors'> =>
    defineChannel({
        name: 'list-contributors',
        schema: empty(),
        run: () => handler.handle(),
    });
