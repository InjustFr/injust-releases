import type { ChangeReleaseTypeHandler } from '../../Application/ChangeReleaseType/ChangeReleaseTypeHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { RELEASE_TYPES } from '../../../Catalog/Domain/ReleaseType';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const changeReleaseTypeChannel = (handler: ChangeReleaseTypeHandler, show: ShowReleaseHandler): Channel<'change-release-type'> =>
    defineChannel({
        name: 'change-release-type',
        schema: object({ id: id(), type: choice(RELEASE_TYPES) }),
        run: (input) => {
            handler.handle({ id: idOf(input.id), type: input.type });
            return show.handle(idOf(input.id));
        },
    });
