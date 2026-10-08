import type { MoveLibraryRootHandler } from '../../../Application/Library/MoveLibraryRoot/MoveLibraryRootHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, path } from '../Payload';

export const moveLibraryRootChannel = (handler: MoveLibraryRootHandler): Channel<'move-library-root'> =>
    defineChannel({
        name: 'move-library-root',
        schema: object({ id: id(), path: path() }),
        run: (input) => handler.handle({ id: idOf(input.id), path: input.path }),
    });
