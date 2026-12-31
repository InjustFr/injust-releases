import type { DeleteReleaseHandler } from '../../Application/DeleteRelease/DeleteReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const deleteReleaseChannel = (handler: DeleteReleaseHandler): Channel<'delete-release'> =>
    defineChannel({ name: 'delete-release', schema: object({ id: id() }), run: (input) => handler.handle({ id: idOf(input.id) }) });
