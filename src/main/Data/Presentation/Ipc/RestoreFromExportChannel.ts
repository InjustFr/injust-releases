import type { RestoreFromExportHandler } from '../../Application/RestoreFromExport/RestoreFromExportHandler';
import type { AppLifecycle } from '../../../Shared/Presentation/Native/AppLifecycle';
import { OpenPurpose, type Dialogs } from '../../../Shared/Presentation/Native/Dialogs';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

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
