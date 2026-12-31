import type { ResolveLibraryRootHandler } from '../../../../Library/Application/ResolveLibraryRoot/ResolveLibraryRootHandler';
import { PathNotFound } from '../../../../Library/Domain/Exception/PathNotFound';
import { idOf } from '../../../Domain/Id';
import type { Shell } from '../../Native/Shell';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const showLibraryRootChannel = (resolve: ResolveLibraryRootHandler, shell: Shell): Channel<'show-library-root'> =>
    defineChannel({
        name: 'show-library-root',
        schema: object({ id: id() }),
        run: async (input) => {
            const root = await resolve.handle(idOf(input.id));
            if (!root.exists) {
                throw new PathNotFound(root.name);
            }
            shell.reveal(root.path);
            return null;
        },
    });
