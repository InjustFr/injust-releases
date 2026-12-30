import type { EditContributorHandler } from '../../Application/EditContributor/EditContributorHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';
import { contributorFields } from './ContributorPayload';

export const editContributorChannel = (handler: EditContributorHandler): Channel<'edit-contributor'> =>
    defineChannel({
        name: 'edit-contributor',
        schema: object({ id: id(), ...contributorFields }),
        run: (input) => handler.handle({ ...input, id: idOf(input.id) }),
    });
