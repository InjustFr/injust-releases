import type { ResolveLinkedFileHandler } from '../../../../Library/Application/ResolveLinkedFile/ResolveLinkedFileHandler';
import { PathNotFound } from '../../../../Library/Domain/Exception/PathNotFound';
import { idOf } from '../../../Domain/Id';
import type { Shell } from '../../Native/Shell';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const quickLookLinkedFileChannel = (resolve: ResolveLinkedFileHandler, shell: Shell): Channel<'quick-look-linked-file'> =>
    defineChannel({
        name: 'quick-look-linked-file',
        schema: object({ linkId: id() }),
        run: async (input) => {
            const file = await resolve.handle(idOf(input.linkId));
            if (!file.exists || file.realPath === null) {
                throw new PathNotFound(file.name);
            }
            shell.quickLook(file.realPath);
            return null;
        },
    });
