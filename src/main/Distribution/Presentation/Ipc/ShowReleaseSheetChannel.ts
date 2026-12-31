import type { ShowReleaseSheetHandler } from '../../Application/ShowReleaseSheet/ShowReleaseSheetHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const showReleaseSheetChannel = (handler: ShowReleaseSheetHandler): Channel<'show-release-sheet'> =>
    defineChannel({
        name: 'show-release-sheet',
        schema: object({ releaseId: id() }),
        run: (input) => handler.handle(idOf(input.releaseId)),
    });
