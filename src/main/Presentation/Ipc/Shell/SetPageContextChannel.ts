import type { MenuControl } from '../../Native/MenuControl';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { flag, object } from '../Payload';

export const setPageContextChannel = (menu: MenuControl): Channel<'set-page-context'> =>
    defineChannel({
        name: 'set-page-context',
        schema: object({ linkFiles: flag() }),
        run: (input) => {
            menu.enableLinkFiles(input.linkFiles);
            return null;
        },
    });
