import type { RelinkFileHandler } from '../../Application/RelinkFile/RelinkFileHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object, path } from '../../../Shared/Presentation/Ipc/Payload';

export const relinkFileChannel = (handler: RelinkFileHandler): Channel<'relink-file'> =>
    defineChannel({
        name: 'relink-file',
        schema: object({ linkId: id(), path: path() }),
        run: (input) => handler.handle({ linkId: idOf(input.linkId), path: input.path }),
    });
