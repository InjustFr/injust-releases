import type { ResolveLinkedFileHandler } from '../../../../Library/Application/ResolveLinkedFile/ResolveLinkedFileHandler';
import { CannotOpenFile } from '../../../../Library/Domain/Exception/CannotOpenFile';
import { NotOpenable } from '../../../../Library/Domain/Exception/NotOpenable';
import { PathNotFound } from '../../../../Library/Domain/Exception/PathNotFound';
import { idOf } from '../../../Domain/Id';
import type { Shell } from '../../Native/Shell';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const obsidianUrl = (path: string): string => `obsidian://open?path=${encodeURIComponent(path)}`;

export const openLinkedFileChannel = (resolve: ResolveLinkedFileHandler, shell: Shell): Channel<'open-linked-file'> =>
    defineChannel({
        name: 'open-linked-file',
        schema: object({ linkId: id() }),
        run: async (input) => {
            const file = await resolve.handle(idOf(input.linkId));
            if (!file.exists) {
                throw new PathNotFound(file.name);
            }
            if (!file.openable || file.realPath === null) {
                throw new NotOpenable(file.name);
            }
            if (file.opensWith === 'obsidian') {
                await shell.openUrl(obsidianUrl(file.realPath));
                return null;
            }
            if ((await shell.open(file.realPath)) !== '') {
                throw new CannotOpenFile(file.name);
            }
            return null;
        },
    });
