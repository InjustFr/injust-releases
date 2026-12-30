import type { SaveSuperProductivityPluginHandler } from '../../Application/SaveSuperProductivityPlugin/SaveSuperProductivityPluginHandler';
import { SavePurpose, type Dialogs } from '../../../Shared/Presentation/Native/Dialogs';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const saveSpPluginChannel = (handler: SaveSuperProductivityPluginHandler, dialogs: Dialogs): Channel<'save-sp-plugin'> =>
    defineChannel({
        name: 'save-sp-plugin',
        schema: empty(),
        run: async () => {
            handler.ensureAvailable();
            const path = await dialogs.savePath(SavePurpose.SavePlugin, handler.defaultName());
            return path === null ? { canceled: true } : handler.handle(path);
        },
    });
