import type { Shell } from '../../Native/Shell';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { empty } from '../Payload';

export const openDataFolderChannel = (shell: Shell, folder: string): Channel<'open-data-folder'> =>
    defineChannel({
        name: 'open-data-folder',
        schema: empty(),
        run: async () => {
            await shell.open(folder);
            return null;
        },
    });
