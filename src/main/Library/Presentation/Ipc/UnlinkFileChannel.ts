import type { UnlinkFileHandler } from '../../Application/UnlinkFile/UnlinkFileHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const unlinkFileChannel = (handler: UnlinkFileHandler): Channel<'unlink-file'> =>
    defineChannel({
        name: 'unlink-file',
        schema: object({ linkId: id() }),
        run: (input) => handler.handle(idOf(input.linkId)),
    });
