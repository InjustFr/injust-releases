import type { RestoreFromExportHandler } from '../../../Application/Data/RestoreFromExport/RestoreFromExportHandler';
import type { AppLifecycle } from '../../Native/AppLifecycle';
import { OpenPurpose, type Dialogs } from '../../Native/Dialogs';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const restoreFromExportChannel = (
    handler: RestoreFromExportHandler,
    dialogs: Dialogs,
    lifecycle: AppLifecycle,
): Channel<'restore-from-export'> =>
    defineChannel({
        name: 'restore-from-export',
        schema: empty(),
        run: async () => {
            const chosen = await dialogs.openPaths(OpenPurpose.RestoreFromExport);
            const path = chosen?.[0];
            if (path === undefined) {
                return { canceled: true };
            }
            handler.handle(path);
            lifecycle.relaunch();
            return { canceled: false };
        },
    });
