import { CONTEXT_MENU_LABEL_MAX, CONTEXT_MENU_MAX_ITEMS, ROW_MENU_IDS } from '../../../../../contract/channels';
import type { ContextMenu } from '../../Native/ContextMenu';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, flag, list, object, text } from '../Payload';

export const showContextMenuChannel = (menu: ContextMenu): Channel<'show-context-menu'> =>
    defineChannel({
        name: 'show-context-menu',
        schema: object({
            items: list(
                object({ id: choice(ROW_MENU_IDS), label: text(CONTEXT_MENU_LABEL_MAX), enabled: flag(), separator: flag() }),
                CONTEXT_MENU_MAX_ITEMS,
            ),
        }),
        run: async (input) => ({ chosen: await menu.popup(input.items) }),
    });
