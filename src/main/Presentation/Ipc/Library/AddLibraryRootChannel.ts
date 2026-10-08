import type { AddLibraryRootHandler } from '../../../Application/Library/AddLibraryRoot/AddLibraryRootHandler';
import { ROOT_NAME_MAX } from '../../../Domain/Library/LibraryRoot';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { object, path, title } from '../Payload';

export const addLibraryRootChannel = (handler: AddLibraryRootHandler): Channel<'add-library-root'> =>
    defineChannel({
        name: 'add-library-root',
        schema: object({ path: path(), name: title(ROOT_NAME_MAX) }),
        run: (input) => handler.handle({ path: input.path, name: input.name }),
    });
