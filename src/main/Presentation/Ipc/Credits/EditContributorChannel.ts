import type { EditContributorHandler } from '../../../Application/Credits/EditContributor/EditContributorHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';
import { contributorFields } from './ContributorPayload';

export const editContributorChannel = (handler: EditContributorHandler): Channel<'edit-contributor'> =>
    defineChannel({
        name: 'edit-contributor',
        schema: object({ id: id(), ...contributorFields }),
        run: (input) => handler.handle({ ...input, id: idOf(input.id) }),
    });
