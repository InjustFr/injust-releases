import type { ScanLinkSuggestionsHandler } from '../../Application/ScanLinkSuggestions/ScanLinkSuggestionsHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const scanLinkSuggestionsChannel = (handler: ScanLinkSuggestionsHandler): Channel<'scan-link-suggestions'> =>
    defineChannel({
        name: 'scan-link-suggestions',
        schema: object({ rootId: id() }),
        run: (input) => handler.handle(idOf(input.rootId)),
    });
