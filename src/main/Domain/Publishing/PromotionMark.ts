import type { Day } from '../Shared/Day';
import type { Id } from '../Shared/Id';
import type { Instant } from '../Shared/Instant';

export const MarkType = {
    Start: 'start',
    Stop: 'stop',
} as const;
export type MarkType = (typeof MarkType)[keyof typeof MarkType];

export const MARK_TYPES: readonly MarkType[] = Object.values(MarkType);

export interface PromotionMark {
    readonly id: Id<'PromotionMark'>;
    readonly day: Day;
    readonly mark: MarkType;
    readonly createdAt: Instant;
}
