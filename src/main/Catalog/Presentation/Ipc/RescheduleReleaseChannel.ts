import * as v from 'valibot';
import type { RescheduleReleaseHandler } from '../../Application/RescheduleRelease/RescheduleReleaseHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, flag, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const rescheduleReleaseChannel = (handler: RescheduleReleaseHandler): Channel<'reschedule-release'> =>
    defineChannel({
        name: 'reschedule-release',
        schema: object({ id: id(), releaseOn: v.nullable(day()), shiftSingles: flag() }),
        run: (input) =>
            handler.handle({ id: idOf(input.id), releaseOn: DayParameter.nullable(input.releaseOn), shiftSingles: input.shiftSingles }),
    });
