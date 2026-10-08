import type { RenameLibraryRootHandler } from '../../../Application/Library/RenameLibraryRoot/RenameLibraryRootHandler';
import { ROOT_NAME_MAX } from '../../../Domain/Library/LibraryRoot';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, title } from '../Payload';

export const renameLibraryRootChannel = (handler: RenameLibraryRootHandler): Channel<'rename-library-root'> =>
    defineChannel({
        name: 'rename-library-root',
        schema: object({ id: id(), name: title(ROOT_NAME_MAX) }),
        run: (input) => handler.handle({ id: idOf(input.id), name: input.name }),
    });
