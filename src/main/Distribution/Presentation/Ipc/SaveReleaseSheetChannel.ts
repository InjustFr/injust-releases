import type { SaveReleaseSheetHandler } from '../../Application/SaveReleaseSheet/SaveReleaseSheetHandler';
import { idOf } from '../../../Shared/Domain/Id';
import { SavePurpose, type Dialogs } from '../../../Shared/Presentation/Native/Dialogs';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const saveReleaseSheetChannel = (handler: SaveReleaseSheetHandler, dialogs: Dialogs): Channel<'save-release-sheet'> =>
    defineChannel({
        name: 'save-release-sheet',
        schema: object({ releaseId: id() }),
        run: async (input) => {
            const releaseId = idOf<'Release'>(input.releaseId);
            const path = await dialogs.savePath(SavePurpose.SaveReleaseSheet, await handler.defaultName(releaseId));
            return path === null ? { canceled: true } : handler.handle(releaseId, path);
        },
    });
