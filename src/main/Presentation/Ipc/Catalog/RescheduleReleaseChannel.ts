import * as v from 'valibot';
import type { RescheduleReleaseHandler } from '../../../Application/Catalog/RescheduleRelease/RescheduleReleaseHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, flag, id, object } from '../Payload';

export const rescheduleReleaseChannel = (handler: RescheduleReleaseHandler): Channel<'reschedule-release'> =>
    defineChannel({
        name: 'reschedule-release',
        schema: object({ id: id(), releaseOn: v.nullable(day()), shiftSingles: flag() }),
        run: (input) =>
            handler.handle({ id: idOf(input.id), releaseOn: DayParameter.nullable(input.releaseOn), shiftSingles: input.shiftSingles }),
    });
