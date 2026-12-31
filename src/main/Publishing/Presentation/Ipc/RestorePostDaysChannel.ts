import * as v from 'valibot';
import type { PostDayView } from '../../../../contract/views';
import type { DayOfPost } from '../../Application/PostShifts';
import { Instant } from '../../../Shared/Domain/Instant';
import { WORK_STATUSES, type WorkStatus } from '../../../Shared/Domain/WorkStatus';
import type { RestorePostDaysHandler } from '../../Application/RestorePostDays/RestorePostDaysHandler';
import { PostKey } from '../../Domain/PostKey';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { anyPostKey, choice, day, id, instant, list, object } from '../../../Shared/Presentation/Ipc/Payload';

export const POST_DAYS_MAX = 400;

const postState = () => object({ day: day(), status: choice(WORK_STATUSES) });

export const postDays = () =>
    list(object({ key: anyPostKey(), day: day(), left: postState(), blankAsOf: v.nullable(instant()) }), POST_DAYS_MAX);

const stateOf = (state: { day: string; status: WorkStatus }) => ({ day: DayParameter.of(state.day), status: state.status });

export const dayOfPost = (entry: PostDayView): DayOfPost => ({
    key: PostKey.parse(entry.key),
    day: DayParameter.of(entry.day),
    left: stateOf(entry.left),
    blankAsOf: entry.blankAsOf === null ? null : Instant.of(entry.blankAsOf),
});

export const restorePostDaysChannel = (handler: RestorePostDaysHandler): Channel<'restore-post-days'> =>
    defineChannel({
        name: 'restore-post-days',
        schema: object({
            days: postDays(),
            remove: v.nullable(object({ key: anyPostKey(), left: postState() })),
            series: v.nullable(object({ id: id(), firstOn: v.nullable(day()), kept: postDays() })),
        }),
        run: (input) =>
            handler.handle({
                days: input.days.map(dayOfPost),
                remove: input.remove === null ? null : { key: PostKey.parse(input.remove.key), left: stateOf(input.remove.left) },
                series:
                    input.series === null
                        ? null
                        : {
                              id: idOf<'Series'>(input.series.id),
                              firstOn: input.series.firstOn === null ? null : DayParameter.of(input.series.firstOn),
                              kept: input.series.kept.map(dayOfPost),
                          },
            }),
    });
