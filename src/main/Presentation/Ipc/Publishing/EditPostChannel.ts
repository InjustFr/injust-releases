import * as v from 'valibot';
import type { EditPostHandler } from '../../../Application/Publishing/EditPost/EditPostHandler';
import { PostKey } from '../../../Domain/Publishing/PostKey';
import { POST_KINDS } from '../../../Domain/Publishing/PostKind';
import { POST_NOTES_MAX, POST_TITLE_MAX } from '../../../Domain/Publishing/PublishingConstants';
import { VIDEO_PROGRESSES } from '../../../Domain/Publishing/VideoProgress';
import { idOf } from '../../../Domain/Shared/Id';
import { WORK_STATUSES } from '../../../Domain/Shared/WorkStatus';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { choice, day, id, object, anyPostKey, text } from '../Payload';

export const editPostChannel = (handler: EditPostHandler): Channel<'edit-post'> =>
    defineChannel({
        name: 'edit-post',
        schema: object({
            key: anyPostKey(),
            songId: v.nullable(id()),
            kind: v.nullable(choice(POST_KINDS)),
            title: v.nullable(text(POST_TITLE_MAX)),
            notes: v.nullable(text(POST_NOTES_MAX)),
            day: v.optional(day()),
            status: v.optional(choice(WORK_STATUSES)),
            progress: v.optional(choice(VIDEO_PROGRESSES)),
            seriesId: v.optional(v.nullable(id())),
        }),
        run: (input) =>
            handler.handle({
                key: PostKey.parse(input.key),
                songId: input.songId === null ? null : idOf(input.songId),
                kind: input.kind,
                title: input.title,
                notes: input.notes,
                day: input.day === undefined ? null : DayParameter.of(input.day),
                status: input.status ?? null,
                progress: input.progress ?? null,
                ...(input.seriesId === undefined ? {} : { seriesId: input.seriesId === null ? null : idOf<'Series'>(input.seriesId) }),
            }),
    });
