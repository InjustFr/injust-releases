import type { AttachSingleHandler } from '../../Application/AttachSingle/AttachSingleHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const attachSingleChannel = (handler: AttachSingleHandler, show: ShowReleaseHandler): Channel<'attach-single'> =>
    defineChannel({
        name: 'attach-single',
        schema: object({ id: id(), parentId: id() }),
        run: (input) => {
            handler.handle({ id: idOf(input.id), parentId: idOf(input.parentId) });
            return show.handle(idOf(input.id));
        },
    });
