import type { RemoveLibraryRootHandler } from '../../Application/RemoveLibraryRoot/RemoveLibraryRootHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const removeLibraryRootChannel = (handler: RemoveLibraryRootHandler): Channel<'remove-library-root'> =>
    defineChannel({
        name: 'remove-library-root',
        schema: object({ id: id() }),
        run: (input) => handler.handle(idOf(input.id)),
    });
