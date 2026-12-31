import type { ListReleasesHandler } from '../../Application/ListReleases/ListReleasesHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const listReleasesChannel = (handler: ListReleasesHandler): Channel<'list-releases'> =>
    defineChannel({ name: 'list-releases', schema: empty(), run: () => handler.handle() });
