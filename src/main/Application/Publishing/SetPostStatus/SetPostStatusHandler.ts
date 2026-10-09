import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { newId } from '../../../Domain/Shared/Id';
import { WorkStatus } from '../../../Domain/Shared/WorkStatus';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { SetPostStatus } from './SetPostStatus';

export class SetPostStatusHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: SetPostStatus): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            const resolved = PostRecords.resolve(command.key, plan, this.posts);
            if (resolved.record === null && command.status === WorkStatus.Todo) {
                return;
            }
            const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
            PostRecords.store(this.posts, PostRecords.settled(post.withStatus(command.status, now), resolved.slotDay), isNew);
        });
        return this.show.handle();
    }
}
