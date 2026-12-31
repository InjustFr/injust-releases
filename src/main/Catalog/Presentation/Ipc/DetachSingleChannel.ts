import type { DetachSingleHandler } from '../../Application/DetachSingle/DetachSingleHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const detachSingleChannel = (handler: DetachSingleHandler, show: ShowReleaseHandler): Channel<'detach-single'> =>
    defineChannel({
        name: 'detach-single',
        schema: object({ id: id() }),
        run: (input) => {
            handler.handle({ id: idOf(input.id) });
            return show.handle(idOf(input.id));
        },
    });
