import * as v from 'valibot';
import type { TagClipHandler } from '../../../Application/Publishing/TagClip/TagClipHandler';
import { POST_KINDS } from '../../../Domain/Publishing/PostKind';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, object } from '../Payload';

export const tagClipChannel = (handler: TagClipHandler): Channel<'tag-clip'> =>
    defineChannel({
        name: 'tag-clip',
        schema: object({ linkId: id(), songId: v.nullable(id()), kind: v.nullable(choice(POST_KINDS)) }),
        run: (input) =>
            handler.handle({
                linkId: idOf<'FileLink'>(input.linkId),
                songId: input.songId === null ? null : idOf<'Song'>(input.songId),
                kind: input.kind,
            }),
    });
