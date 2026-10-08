import type { DeleteReleaseHandler } from '../../../Application/Catalog/DeleteRelease/DeleteReleaseHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const deleteReleaseChannel = (handler: DeleteReleaseHandler): Channel<'delete-release'> =>
    defineChannel({ name: 'delete-release', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
