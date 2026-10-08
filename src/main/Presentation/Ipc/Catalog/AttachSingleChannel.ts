import type { AttachSingleHandler } from '../../../Application/Catalog/AttachSingle/AttachSingleHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const attachSingleChannel = (handler: AttachSingleHandler): Channel<'attach-single'> =>
    defineChannel({
        name: 'attach-single',
        schema: object({ id: id(), parentId: id() }),
        run: (input) => handler.handle({ id: idOf(input.id), parentId: idOf(input.parentId) }),
    });
