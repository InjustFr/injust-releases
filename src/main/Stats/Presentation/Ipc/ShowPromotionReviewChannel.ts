import type { ShowPromotionReviewHandler } from '../../Application/ShowPromotionReview/ShowPromotionReviewHandler';
import type { Id } from '../../../Shared/Domain/Id';
import type { Channel } from '../../../Shared/Presentation/Ipc/Channel';
import { defineChannel } from '../../../Shared/Presentation/Ipc/defineChannel';
import { id, object } from '../../../Shared/Presentation/Ipc/Payload';

export const showPromotionReviewChannel = (handler: ShowPromotionReviewHandler): Channel<'show-promotion-review'> =>
    defineChannel({
        name: 'show-promotion-review',
        schema: object({ releaseId: id() }),
        run: (input) => handler.handle(input.releaseId as Id<'Release'>),
    });
