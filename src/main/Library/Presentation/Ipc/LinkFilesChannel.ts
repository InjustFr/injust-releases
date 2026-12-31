import * as v from 'valibot';
import type { LinkFilesHandler } from '../../Application/LinkFiles/LinkFilesHandler';
import { FILE_KINDS } from '../../Domain/FileKind';
import { LINK_TARGET_TYPES } from '../../Domain/LinkTarget';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, list, object, path, ValidationKey } from '../../../Shared/Presentation/Ipc/Payload';

export const LINK_PATHS_MAX = 200;

export function linkTarget() {
    return object({ type: choice(LINK_TARGET_TYPES), id: id() });
}

export const linkFilesChannel = (handler: LinkFilesHandler): Channel<'link-files'> =>
    defineChannel({
        name: 'link-files',
        schema: object({
            target: linkTarget(),
            paths: v.pipe(list(path(), LINK_PATHS_MAX), v.minLength(1, ValidationKey.Required)),
            kind: v.nullable(choice(FILE_KINDS)),
        }),
        run: (input) => handler.handle({ target: { type: input.target.type, id: input.target.id }, paths: input.paths, kind: input.kind }),
    });
