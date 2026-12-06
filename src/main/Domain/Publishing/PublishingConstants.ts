import { Day } from '../Shared/Day';
import { PromotionPhase } from './PromotionPhase';

export const HORIZON_DAYS = 56;
export const MISSED_SHOWN_DAYS = 14;
export const MAX_WEEK_POSTS_PER_DAY = 3;
export const RHYTHM_IN_RELEASE_WEEKS_FROM = Day.of('2026-12-06');
export const WEIGHTS: Readonly<Record<PromotionPhase, number>> = {
    [PromotionPhase.Pre]: 2,
    [PromotionPhase.Fresh]: 3,
    [PromotionPhase.Settling]: 2,
    [PromotionPhase.Catalogue]: 1,
};
export const FRESH_UNTIL = 28;
export const SETTLING_UNTIL = 84;
export const FOOTAGE_EDIT_DAYS = 7;
export const CAMPAIGN_FALLBACK = -21;
export const PROMOTE_AHEAD_DAYS = 365;
export const POST_DAY_RANGE = 365;
export const RECENTLY_OUT_DAYS = 84;
export const POST_TITLE_MAX = 120;
export const POST_NOTES_MAX = 2000;
export const CLIP_USED_BACK_DAYS = 3650;
export const POST_CLIPS_MAX = 12;
export const CLIP_IMPORT_DEPTH = 3;
export const CLIP_IMPORT_ENTRIES = 2000;
export const CLIP_IMPORT_PROBES = 300;
