import type { PublishingView } from '../../../../contract/views';
import type { SongPromotionRepository } from '../../../Domain/Publishing/SongPromotionRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PromotionContexts } from '../PromotionContexts';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StartPromotion } from './StartPromotion';

export class StartPromotionHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly promotions: SongPromotionRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: StartPromotion): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            const song = index.song(command.songId);
            const promotion = this.promotions.of(song.id());
            promotion.startOn(command.on, PromotionContexts.of(index, song), today, now, () => newId<'PromotionMark'>());
            this.promotions.save(promotion);
        });
        return this.show.handle();
    }
}
