import * as v from 'valibot';
import type { AddPostHandler } from '../../Application/AddPost/AddPostHandler';
import { POST_KINDS } from '../../Domain/PostKind';
import { POST_CLIPS_MAX, POST_NOTES_MAX, POST_TITLE_MAX } from '../../Domain/PublishingConstants';
import { idOf } from '../../../Shared/Domain/Id';
import { WORK_STATUSES, WorkStatus } from '../../../Shared/Domain/WorkStatus';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { choice, day, id, list, object, text } from '../../../Shared/Presentation/Ipc/Payload';
import { PostKey } from '../../Domain/PostKey';
import { postDays } from './RestorePostDaysChannel';

export const addPostChannel = (handler: AddPostHandler): Channel<'add-post'> =>
    defineChannel({
        name: 'add-post',
        schema: object({
            day: day(),
            songId: v.nullable(id()),
            kind: v.nullable(choice(POST_KINDS)),
            title: v.nullable(text(POST_TITLE_MAX)),
            notes: v.nullable(text(POST_NOTES_MAX)),
            status: v.optional(choice(WORK_STATUSES), WorkStatus.Todo),
            clipIds: v.optional(list(id(), POST_CLIPS_MAX), []),
            seriesId: v.optional(v.nullable(id()), null),
            days: v.optional(postDays()),
        }),
        run: (input) =>
            handler.handle({
                day: DayParameter.of(input.day),
                songId: input.songId === null ? null : idOf(input.songId),
                kind: input.kind,
                title: input.title,
                notes: input.notes,
                status: input.status,
                clipIds: input.clipIds.map((clipId) => idOf<'FileLink'>(clipId)),
                seriesId: input.seriesId === null ? null : idOf<'Series'>(input.seriesId),
                ...(input.days === undefined
                    ? {}
                    : { days: input.days.map((entry) => ({ key: PostKey.parse(entry.key), day: DayParameter.of(entry.day) })) }),
            }),
    });
