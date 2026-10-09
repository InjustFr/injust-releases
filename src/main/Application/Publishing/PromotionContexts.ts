import { Campaigns } from '../../Domain/Publishing/Campaigns';
import type { PromotionContext } from '../../Domain/Publishing/SongPromotion';
import { Day } from '../../Domain/Shared/Day';
import type { Song } from '../../Domain/Studio/Song';
import type { CatalogIndex } from '../Catalog/CatalogIndex';

export const PromotionContexts = {
    of(index: CatalogIndex, song: Song): PromotionContext {
        const shelvedAt = song.shelvedAt();
        return {
            title: song.title(),
            starts: Campaigns.startsOf(index.releasesOf(song.id()), (release) => index.planOf(release), index.zone),
            shelvedOn: shelvedAt === null ? null : Day.at(shelvedAt, index.zone),
        };
    },
};
