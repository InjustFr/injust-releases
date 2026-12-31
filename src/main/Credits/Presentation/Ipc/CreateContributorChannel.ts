import * as v from 'valibot';
import type { CreateContributorHandler } from '../../Application/CreateContributor/CreateContributorHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';
import { contributorFields } from './ContributorPayload';

export const createContributorChannel = (handler: CreateContributorHandler): Channel<'create-contributor'> =>
    defineChannel({
        name: 'create-contributor',
        schema: object({ id: v.optional(id()), ...contributorFields }),
        run: (input) => handler.handle({ ...input, id: input.id === undefined ? null : idOf(input.id) }),
    });
