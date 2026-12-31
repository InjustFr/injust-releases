import type { ConfigureBackupHandler } from '../../Application/ConfigureBackup/ConfigureBackupHandler';
import type { ShowSettingsHandler } from '../../../Overview/Application/ShowSettings/ShowSettingsHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { flag, object } from '../../../Shared/Presentation/Ipc/Payload';

export const configureBackupChannel = (handler: ConfigureBackupHandler, show: ShowSettingsHandler): Channel<'configure-backup'> =>
    defineChannel({
        name: 'configure-backup',
        schema: object({ enabled: flag() }),
        run: (input) => {
            handler.handle(input.enabled);
            return show.handle();
        },
    });
