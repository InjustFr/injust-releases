import type { PickClipHandler } from '../../../Application/Publishing/PickClip/PickClipHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { clipPostKey, id, object } from '../Payload';

export const pickClipChannel = (handler: PickClipHandler): Channel<'pick-clip'> =>
    defineChannel({
        name: 'pick-clip',
        schema: object({ linkId: id(), postKey: clipPostKey() }),
        run: (input) => handler.handle({ linkId: idOf<'FileLink'>(input.linkId), postKey: PostKey.parse(input.postKey) }),
    });
