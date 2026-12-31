import { Campaigns } from '../Domain/Campaigns';
import type { PromotionContext } from '../Domain/SongPromotion';
import { Day } from '../../Shared/Domain/Day';
import type { Song } from '../../Studio/Domain/Song';
import type { CatalogIndex } from './CatalogIndex';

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
