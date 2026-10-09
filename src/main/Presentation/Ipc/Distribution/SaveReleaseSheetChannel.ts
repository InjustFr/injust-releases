import type { SaveReleaseSheetHandler } from '../../../Application/Distribution/SaveReleaseSheet/SaveReleaseSheetHandler';
import { idOf } from '../../../Domain/Shared/Id';
import { SavePurpose, type Dialogs } from '../../Native/Dialogs';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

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
