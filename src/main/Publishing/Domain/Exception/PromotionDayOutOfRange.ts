import { InvalidPromotion } from './InvalidPromotion';

export class PromotionDayOutOfRange extends InvalidPromotion {
    constructor() {
        super('promotion.day_out_of_range');
    }
}
