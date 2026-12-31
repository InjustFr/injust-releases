import type { Shell } from '../../Native/Shell';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { httpsUrl, object } from '../Payload';

export const openExternalChannel = (shell: Shell): Channel<'open-external'> =>
    defineChannel({
        name: 'open-external',
        schema: object({ url: httpsUrl() }),
        run: async (input) => {
            await shell.openUrl(input.url);
            return null;
        },
    });
