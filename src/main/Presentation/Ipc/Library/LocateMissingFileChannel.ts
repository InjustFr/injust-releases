import type { LocateMissingFileHandler } from '../../../Application/Library/LocateMissingFile/LocateMissingFileHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const locateMissingFileChannel = (handler: LocateMissingFileHandler): Channel<'locate-missing-file'> =>
    defineChannel({
        name: 'locate-missing-file',
        schema: object({ linkId: id() }),
        run: (input) => handler.handle(idOf(input.linkId)),
    });
