import type { MoveLibraryRootHandler } from '../../Application/MoveLibraryRoot/MoveLibraryRootHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, path } from '../../../Shared/Presentation/Ipc/Payload';

export const moveLibraryRootChannel = (handler: MoveLibraryRootHandler): Channel<'move-library-root'> =>
    defineChannel({
        name: 'move-library-root',
        schema: object({ id: id(), path: path() }),
        run: (input) => handler.handle({ id: idOf(input.id), path: input.path }),
    });
