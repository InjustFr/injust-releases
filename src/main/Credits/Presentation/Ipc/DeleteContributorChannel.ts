import type { DeleteContributorHandler } from '../../Application/DeleteContributor/DeleteContributorHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const deleteContributorChannel = (handler: DeleteContributorHandler): Channel<'delete-contributor'> =>
    defineChannel({
        name: 'delete-contributor',
        schema: object({ id: id() }),
        run: (input) => handler.handle(idOf(input.id)),
    });
