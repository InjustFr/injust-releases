import type { ChangeReleaseTypeHandler } from '../../../Application/Catalog/ChangeReleaseType/ChangeReleaseTypeHandler';
import { RELEASE_TYPES } from '../../../Domain/Catalog/ReleaseType';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, object } from '../Payload';

export const changeReleaseTypeChannel = (handler: ChangeReleaseTypeHandler): Channel<'change-release-type'> =>
    defineChannel({
        name: 'change-release-type',
        schema: object({ id: id(), type: choice(RELEASE_TYPES) }),
        run: (input) => handler.handle({ id: idOf(input.id), type: input.type }),
    });
