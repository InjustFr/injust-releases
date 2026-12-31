import * as v from 'valibot';
import type { EditPostHandler } from '../../Application/EditPost/EditPostHandler';
import { PostKey } from '../../Domain/PostKey';
import { POST_KINDS } from '../../Domain/PostKind';
import { POST_NOTES_MAX, POST_TITLE_MAX } from '../../Domain/PublishingConstants';
import { VIDEO_PROGRESSES } from '../../Domain/VideoProgress';
import { idOf } from '../../../Shared/Domain/Id';
import { WORK_STATUSES } from '../../../Shared/Domain/WorkStatus';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, id, object, anyPostKey, text } from '../../../Shared/Presentation/Ipc/Payload';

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
