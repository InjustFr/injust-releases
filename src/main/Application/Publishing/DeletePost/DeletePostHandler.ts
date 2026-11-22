import type { PublishingView } from '../../../../contract/views';
import type { ClipRepository } from '../../../Domain/Publishing/ClipRepository';
import { GeneratedPostNotDeletable } from '../../../Domain/Publishing/Exception/GeneratedPostNotDeletable';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { DeletePost } from './DeletePost';

export class DeletePostHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
        private readonly clips: ClipRepository,
    ) {}

    handle(command: DeletePost): PublishingView {
        const today = this.today.date();
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            const { record } = PostRecords.resolve(command.key, plan, this.posts);
            if (record === null) {
                throw new GeneratedPostNotDeletable();
            }
            const slot = record.slot();
            if (slot !== null && (slot.isStep() || plan.generated(slot))) {
                throw new GeneratedPostNotDeletable();
            }
            this.posts.remove(record.id());
            this.clips.releasePicks(record.key(), this.today.now());
        });
        return this.show.handle();
    }
}
