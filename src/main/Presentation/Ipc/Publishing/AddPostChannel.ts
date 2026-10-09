import * as v from 'valibot';
import type { AddPostHandler } from '../../../Application/Publishing/AddPost/AddPostHandler';
import { POST_KINDS } from '../../../Domain/Publishing/PostKind';
import { POST_NOTES_MAX, POST_TITLE_MAX } from '../../../Domain/Publishing/PublishingConstants';
import { idOf } from '../../../Domain/Shared/Id';
import { WORK_STATUSES, WorkStatus } from '../../../Domain/Shared/WorkStatus';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { choice, day, id, object, text } from '../Payload';

export const addPostChannel = (handler: AddPostHandler): Channel<'add-post'> =>
    defineChannel({
        name: 'add-post',
        schema: object({
            day: day(),
            songId: v.nullable(id()),
            kind: choice(POST_KINDS),
            title: v.nullable(text(POST_TITLE_MAX)),
            notes: v.nullable(text(POST_NOTES_MAX)),
            status: v.optional(choice(WORK_STATUSES), WorkStatus.Todo),
        }),
        run: (input) =>
            handler.handle({
                day: DayParameter.of(input.day),
                songId: input.songId === null ? null : idOf(input.songId),
                kind: input.kind,
                title: input.title,
                notes: input.notes,
                status: input.status,
            }),
    });
