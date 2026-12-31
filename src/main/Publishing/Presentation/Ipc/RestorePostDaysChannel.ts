import * as v from 'valibot';
import type { RestorePostDaysHandler } from '../../Application/RestorePostDays/RestorePostDaysHandler';
import { PostKey } from '../../Domain/PostKey';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { anyPostKey, day, id, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const POST_DAYS_MAX = 400;

export const postDays = () => list(object({ key: anyPostKey(), day: day() }), POST_DAYS_MAX);

export const restorePostDaysChannel = (handler: RestorePostDaysHandler): Channel<'restore-post-days'> =>
    defineChannel({
        name: 'restore-post-days',
        schema: object({
            days: postDays(),
            remove: v.nullable(anyPostKey()),
            series: v.nullable(object({ id: id(), firstOn: v.nullable(day()) })),
        }),
        run: (input) =>
            handler.handle({
                days: input.days.map((entry) => ({ key: PostKey.parse(entry.key), day: DayParameter.of(entry.day) })),
                remove: input.remove === null ? null : PostKey.parse(input.remove),
                series:
                    input.series === null
                        ? null
                        : {
                              id: idOf<'Series'>(input.series.id),
                              firstOn: input.series.firstOn === null ? null : DayParameter.of(input.series.firstOn),
                          },
            }),
    });
