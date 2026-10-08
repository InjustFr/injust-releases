import type { RemoveLibraryRootHandler } from '../../../Application/Library/RemoveLibraryRoot/RemoveLibraryRootHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const removeLibraryRootChannel = (handler: RemoveLibraryRootHandler): Channel<'remove-library-root'> =>
    defineChannel({
        name: 'remove-library-root',
        schema: object({ id: id() }),
        run: (input) => handler.handle(idOf(input.id)),
    });
