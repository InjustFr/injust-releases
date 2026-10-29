import * as v from 'valibot';
import type { TagClipsHandler } from '../../../Application/Publishing/TagClips/TagClipsHandler';
import { POST_KINDS } from '../../../Domain/Publishing/PostKind';
import { CLIP_IMPORT_ENTRIES } from '../../../Domain/Publishing/PublishingConstants';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { choice, id, list, object } from '../Payload';

export const tagClipsChannel = (handler: TagClipsHandler): Channel<'tag-clips'> =>
    defineChannel({
        name: 'tag-clips',
        schema: object({
            clips: list(object({ linkId: id(), songId: v.nullable(id()), kind: v.nullable(choice(POST_KINDS)) }), CLIP_IMPORT_ENTRIES),
        }),
        run: (input) =>
            handler.handle({
                clips: input.clips.map((clip) => ({
                    linkId: idOf<'FileLink'>(clip.linkId),
                    songId: clip.songId === null ? null : idOf<'Song'>(clip.songId),
                    kind: clip.kind,
                })),
            }),
    });
