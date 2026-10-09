import type { SaveSuperProductivityPluginHandler } from '../../../Application/Tasks/SaveSuperProductivityPlugin/SaveSuperProductivityPluginHandler';
import { SavePurpose, type Dialogs } from '../../Native/Dialogs';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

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
