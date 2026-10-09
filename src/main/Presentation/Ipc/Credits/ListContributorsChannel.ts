import type { ListContributorsHandler } from '../../../Application/Credits/ListContributors/ListContributorsHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const listContributorsChannel = (handler: ListContributorsHandler): Channel<'list-contributors'> =>
    defineChannel({
        name: 'list-contributors',
        schema: empty(),
        run: () => handler.handle(),
    });
