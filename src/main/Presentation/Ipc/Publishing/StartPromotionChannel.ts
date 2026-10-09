import type { StartPromotionHandler } from '../../../Application/Publishing/StartPromotion/StartPromotionHandler';
import { idOf } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { DayParameter } from '../DayParameter';
import { defineChannel } from '../defineChannel';
import { day, id, object } from '../Payload';

export const startPromotionChannel = (handler: StartPromotionHandler): Channel<'start-promotion'> =>
    defineChannel({
        name: 'start-promotion',
        schema: object({ songId: id(), on: day() }),
        run: (input) => handler.handle({ songId: idOf(input.songId), on: DayParameter.of(input.on) }),
    });
