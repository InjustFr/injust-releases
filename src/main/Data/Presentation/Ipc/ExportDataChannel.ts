import type { ExportDataHandler } from '../../Application/ExportData/ExportDataHandler';
import { SavePurpose, type Dialogs } from '../../../Shared/Presentation/Native/Dialogs';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const exportDataChannel = (handler: ExportDataHandler, dialogs: Dialogs): Channel<'export-data'> =>
    defineChannel({
        name: 'export-data',
        schema: empty(),
        run: async () => {
            const path = await dialogs.savePath(SavePurpose.ExportData, handler.defaultName());
            return path === null ? { canceled: true } : handler.handle(path);
        },
    });
