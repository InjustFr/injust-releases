import * as v from 'valibot';
import type { RescheduleReleaseHandler } from '../../Application/RescheduleRelease/RescheduleReleaseHandler';
import type { ShowReleaseHandler } from '../../../Overview/Application/ShowRelease/ShowReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, flag, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const rescheduleReleaseChannel = (handler: RescheduleReleaseHandler, show: ShowReleaseHandler): Channel<'reschedule-release'> =>
    defineChannel({
        name: 'reschedule-release',
        schema: object({ id: id(), releaseOn: v.nullable(day()), shiftSingles: flag() }),
        run: (input) => {
            handler.handle({ id: idOf(input.id), releaseOn: DayParameter.nullable(input.releaseOn), shiftSingles: input.shiftSingles });
            return show.handle(idOf(input.id));
        },
    });
