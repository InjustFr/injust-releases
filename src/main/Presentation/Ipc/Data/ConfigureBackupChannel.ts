import type { ConfigureBackupHandler } from '../../../Application/Data/ConfigureBackup/ConfigureBackupHandler';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { flag, object } from '../Payload';

export const configureBackupChannel = (handler: ConfigureBackupHandler): Channel<'configure-backup'> =>
    defineChannel({
        name: 'configure-backup',
        schema: object({ enabled: flag() }),
        run: (input) => handler.handle(input.enabled),
    });
