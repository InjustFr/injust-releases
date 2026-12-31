import type { ChooseBackupFolderHandler } from '../../Application/ChooseBackupFolder/ChooseBackupFolderHandler';
import { OpenPurpose, type Dialogs } from '../../../Shared/Presentation/Native/Dialogs';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { empty } from '../../../Shared/Presentation/Ipc/Payload';

export const chooseBackupFolderChannel = (handler: ChooseBackupFolderHandler, dialogs: Dialogs): Channel<'choose-backup-folder'> =>
    defineChannel({
        name: 'choose-backup-folder',
        schema: empty(),
        run: async () => {
            const chosen = await dialogs.openPaths(OpenPurpose.BackupFolder);
            return handler.handle(chosen?.[0] ?? null);
        },
    });
