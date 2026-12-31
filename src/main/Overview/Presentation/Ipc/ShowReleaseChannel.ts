import type { ShowReleaseHandler } from '../../Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const showReleaseChannel = (handler: ShowReleaseHandler): Channel<'show-release'> =>
    defineChannel({ name: 'show-release', schema: object({ id: id() }), run: (input) => handler.handle(idOf(input.id)) });
