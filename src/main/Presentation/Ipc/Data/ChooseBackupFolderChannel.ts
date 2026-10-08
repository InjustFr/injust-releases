import type { ChooseBackupFolderHandler } from '../../../Application/Data/ChooseBackupFolder/ChooseBackupFolderHandler';
import { OpenPurpose, type Dialogs } from '../../Native/Dialogs';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const chooseBackupFolderChannel = (handler: ChooseBackupFolderHandler, dialogs: Dialogs): Channel<'choose-backup-folder'> =>
    defineChannel({
        name: 'choose-backup-folder',
        schema: empty(),
        run: async () => {
            const chosen = await dialogs.openPaths(OpenPurpose.BackupFolder);
            return handler.handle(chosen?.[0] ?? null);
        },
    });
