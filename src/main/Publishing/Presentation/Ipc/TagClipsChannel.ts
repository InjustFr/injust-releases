import * as v from 'valibot';
import type { TagClipsHandler } from '../../Application/TagClips/TagClipsHandler';
import { POST_KINDS } from '../../Domain/PostKind';
import { CLIP_IMPORT_ENTRIES } from '../../Domain/PublishingConstants';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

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
