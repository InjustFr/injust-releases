import type { AddLibraryRootHandler } from '../../Application/AddLibraryRoot/AddLibraryRootHandler';
import { ROOT_NAME_MAX } from '../../Domain/LibraryRoot';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { object, path, title } from '../../../Shared/Presentation/Ipc/Payload';

export const addLibraryRootChannel = (handler: AddLibraryRootHandler): Channel<'add-library-root'> =>
    defineChannel({
        name: 'add-library-root',
        schema: object({ path: path(), name: title(ROOT_NAME_MAX) }),
        run: (input) => handler.handle({ path: input.path, name: input.name }),
    });
