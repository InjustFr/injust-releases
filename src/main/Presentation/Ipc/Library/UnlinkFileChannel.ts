import type { UnlinkFileHandler } from '../../../Application/Library/UnlinkFile/UnlinkFileHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const unlinkFileChannel = (handler: UnlinkFileHandler): Channel<'unlink-file'> =>
    defineChannel({
        name: 'unlink-file',
        schema: object({ linkId: id() }),
        run: (input) => handler.handle(idOf(input.linkId)),
    });
