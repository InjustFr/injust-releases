import type { Id } from '../../Shared/Domain/Id';
import type { SongPromotion } from './SongPromotion';

export interface SongPromotionRepository {
    of(songId: Id<'Song'>): SongPromotion;
    save(promotion: SongPromotion): void;
    all(): SongPromotion[];
}
