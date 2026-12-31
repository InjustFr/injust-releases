export const PromotionPhase = {
    Pre: 'pre',
    Fresh: 'fresh',
    Settling: 'settling',
    Catalogue: 'catalogue',
} as const;
export type PromotionPhase = (typeof PromotionPhase)[keyof typeof PromotionPhase];

export const PROMOTION_PHASES: readonly PromotionPhase[] = Object.values(PromotionPhase);
