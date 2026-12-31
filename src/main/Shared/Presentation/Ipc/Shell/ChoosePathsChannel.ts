import type { Dialogs } from '../../Native/Dialogs';
import { READ_PURPOSES } from '../../Native/Dialogs';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, object } from '../Payload';

export const choosePathsChannel = (dialogs: Dialogs): Channel<'choose-paths'> =>
    defineChannel({
        name: 'choose-paths',
        schema: object({ purpose: choice(READ_PURPOSES) }),
        run: async (input) => {
            const paths = await dialogs.openPaths(input.purpose);
            return paths === null ? { canceled: true, paths: [] } : { canceled: false, paths };
        },
    });
