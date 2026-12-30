import type { StartPromotionHandler } from '../../Application/StartPromotion/StartPromotionHandler';
import { idOf } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { DayParameter } from '../../../Shared/Presentation/Ipc/DayParameter';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { day, id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const startPromotionChannel = (handler: StartPromotionHandler): Channel<'start-promotion'> =>
    defineChannel({
        name: 'start-promotion',
        schema: object({ songId: id(), on: day() }),
        run: (input) => handler.handle({ songId: idOf(input.songId), on: DayParameter.of(input.on) }),
    });
