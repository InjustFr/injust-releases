import * as v from 'valibot';
import type { CreateContributorHandler } from '../../../Application/Credits/CreateContributor/CreateContributorHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';
import { contributorFields } from './ContributorPayload';

export const createContributorChannel = (handler: CreateContributorHandler): Channel<'create-contributor'> =>
    defineChannel({
        name: 'create-contributor',
        schema: object({ id: v.optional(id()), ...contributorFields }),
        run: (input) => handler.handle({ ...input, id: input.id === undefined ? null : idOf(input.id) }),
    });
