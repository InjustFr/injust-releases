import type { UnpickClipHandler } from '../../../Application/Publishing/UnpickClip/UnpickClipHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const unpickClipChannel = (handler: UnpickClipHandler): Channel<'unpick-clip'> =>
    defineChannel({
        name: 'unpick-clip',
        schema: object({ linkId: id() }),
        run: (input) => handler.handle({ linkId: idOf<'FileLink'>(input.linkId) }),
    });
