import type { ConfigureBackupHandler } from '../../Application/ConfigureBackup/ConfigureBackupHandler';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { flag, object } from '../../../Shared/Presentation/Ipc/Payload';

export const configureBackupChannel = (handler: ConfigureBackupHandler): Channel<'configure-backup'> =>
    defineChannel({
        name: 'configure-backup',
        schema: object({ enabled: flag() }),
        run: (input) => handler.handle(input.enabled),
    });
