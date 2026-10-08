import type { ShowReleaseHandler } from '../../../Application/Catalog/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const showReleaseChannel = (handler: ShowReleaseHandler): Channel<'show-release'> =>
    defineChannel({ name: 'show-release', schema: object({ id: id() }), run: (input) => handler.handle(idOf(input.id)) });
