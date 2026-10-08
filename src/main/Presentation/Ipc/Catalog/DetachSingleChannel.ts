import type { DetachSingleHandler } from '../../../Application/Catalog/DetachSingle/DetachSingleHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const detachSingleChannel = (handler: DetachSingleHandler): Channel<'detach-single'> =>
    defineChannel({ name: 'detach-single', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
