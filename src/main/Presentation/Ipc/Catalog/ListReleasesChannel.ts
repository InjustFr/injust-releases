import type { ListReleasesHandler } from '../../../Application/Catalog/ListReleases/ListReleasesHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const listReleasesChannel = (handler: ListReleasesHandler): Channel<'list-releases'> =>
    defineChannel({ name: 'list-releases', schema: empty(), run: () => handler.handle() });
