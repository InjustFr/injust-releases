import type { StopPromotionHandler } from '../../../Application/Publishing/StopPromotion/StopPromotionHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const stopPromotionChannel = (handler: StopPromotionHandler): Channel<'stop-promotion'> =>
    defineChannel({
        name: 'stop-promotion',
        schema: object({ songId: id(), on: day() }),
        run: (input) => handler.handle({ songId: idOf(input.songId), on: DayParameter.of(input.on) }),
    });
