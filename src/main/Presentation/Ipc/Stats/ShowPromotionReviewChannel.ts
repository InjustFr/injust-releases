import type { ShowPromotionReviewHandler } from '../../../Application/Stats/ShowPromotionReview/ShowPromotionReviewHandler';
import type { Id } from '../../../Domain/Shared/Id';
import type { Channel } from '../Channel';
import { defineChannel } from '../defineChannel';
import { id, object } from '../Payload';

export const showPromotionReviewChannel = (handler: ShowPromotionReviewHandler): Channel<'show-promotion-review'> =>
    defineChannel({
        name: 'show-promotion-review',
        schema: object({ releaseId: id() }),
        run: (input) => handler.handle(input.releaseId as Id<'Release'>),
    });
