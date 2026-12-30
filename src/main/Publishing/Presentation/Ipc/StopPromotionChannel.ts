import type { StopPromotionHandler } from '../../Application/StopPromotion/StopPromotionHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const stopPromotionChannel = (handler: StopPromotionHandler): Channel<'stop-promotion'> =>
    defineChannel({
        name: 'stop-promotion',
        schema: object({ songId: id(), on: day() }),
        run: (input) => handler.handle({ songId: idOf(input.songId), on: DayParameter.of(input.on) }),
    });
