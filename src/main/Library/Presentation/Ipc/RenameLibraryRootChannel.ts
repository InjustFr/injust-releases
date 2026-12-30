import type { RenameLibraryRootHandler } from '../../Application/RenameLibraryRoot/RenameLibraryRootHandler';
import { ROOT_NAME_MAX } from '../../Domain/LibraryRoot';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, title } from '../../../Shared/Presentation/Ipc/Payload';

export const renameLibraryRootChannel = (handler: RenameLibraryRootHandler): Channel<'rename-library-root'> =>
    defineChannel({
        name: 'rename-library-root',
        schema: object({ id: id(), name: title(ROOT_NAME_MAX) }),
        run: (input) => handler.handle({ id: idOf(input.id), name: input.name }),
    });
