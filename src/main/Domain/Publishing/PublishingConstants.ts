import { PromotionPhase } from './PromotionPhase';

export const HORIZON_DAYS = 56;
export const MISSED_SHOWN_DAYS = 14;
export const QUIET_BEFORE = 2;
export const QUIET_AFTER = 2;
export const MAX_WEEK_POSTS_PER_DAY = 3;
export const WEIGHTS: Readonly<Record<PromotionPhase, number>> = {
    [PromotionPhase.Pre]: 2,
    [PromotionPhase.Fresh]: 3,
    [PromotionPhase.Settling]: 2,
    [PromotionPhase.Catalogue]: 1,
};
export const FRESH_UNTIL = 28;
export const SETTLING_UNTIL = 84;
export const RECENT_KINDS = 2;
export const FOOTAGE_EDIT_DAYS = 7;
export const CAMPAIGN_FALLBACK = -21;
export const PROMOTE_AHEAD_DAYS = 365;
export const POST_DAY_RANGE = 365;
export const RECENTLY_OUT_DAYS = 84;
export const POST_TITLE_MAX = 120;
export const POST_NOTES_MAX = 2000;
