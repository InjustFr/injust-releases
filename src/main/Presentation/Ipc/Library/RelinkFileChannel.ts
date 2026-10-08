import type { RelinkFileHandler } from '../../../Application/Library/RelinkFile/RelinkFileHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object, path } from '../Payload';

export const relinkFileChannel = (handler: RelinkFileHandler): Channel<'relink-file'> =>
    defineChannel({
        name: 'relink-file',
        schema: object({ linkId: id(), path: path() }),
        run: (input) => handler.handle({ linkId: idOf(input.linkId), path: input.path }),
    });
