import type { ShowReleaseSheetHandler } from '../../../Application/Distribution/ShowReleaseSheet/ShowReleaseSheetHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const showReleaseSheetChannel = (handler: ShowReleaseSheetHandler): Channel<'show-release-sheet'> =>
    defineChannel({
        name: 'show-release-sheet',
        schema: object({ releaseId: id() }),
        run: (input) => handler.handle(idOf(input.releaseId)),
    });
