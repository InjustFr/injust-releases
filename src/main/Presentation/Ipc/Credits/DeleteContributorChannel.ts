import type { DeleteContributorHandler } from '../../../Application/Credits/DeleteContributor/DeleteContributorHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const deleteContributorChannel = (handler: DeleteContributorHandler): Channel<'delete-contributor'> =>
    defineChannel({
        name: 'delete-contributor',
        schema: object({ id: id() }),
        run: (input) => handler.handle(idOf(input.id)),
    });
