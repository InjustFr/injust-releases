import type { ExportDataHandler } from '../../../Application/Data/ExportData/ExportDataHandler';
import { SavePurpose, type Dialogs } from '../../Native/Dialogs';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const exportDataChannel = (handler: ExportDataHandler, dialogs: Dialogs): Channel<'export-data'> =>
    defineChannel({
        name: 'export-data',
        schema: empty(),
        run: async () => {
            const path = await dialogs.savePath(SavePurpose.ExportData, handler.defaultName());
            return path === null ? { canceled: true } : handler.handle(path);
        },
    });
