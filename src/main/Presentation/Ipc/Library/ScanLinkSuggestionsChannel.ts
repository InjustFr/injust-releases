import type { ScanLinkSuggestionsHandler } from '../../../Application/Library/ScanLinkSuggestions/ScanLinkSuggestionsHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const scanLinkSuggestionsChannel = (handler: ScanLinkSuggestionsHandler): Channel<'scan-link-suggestions'> =>
    defineChannel({
        name: 'scan-link-suggestions',
        schema: object({ rootId: id() }),
        run: (input) => handler.handle(idOf(input.rootId)),
    });
