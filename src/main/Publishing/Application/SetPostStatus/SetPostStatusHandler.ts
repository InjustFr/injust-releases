import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../Domain/PostRepository';
import { newId } from '../../../Shared/Domain/Id';
import { WorkStatus } from '../../../Shared/Domain/WorkStatus';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { PostRows } from '../PostRows';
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
            const resolved = PostRows.resolve(command.key, plan, this.posts);
            if (resolved.record === null && command.status === WorkStatus.Todo) {
                return;
            }
            const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
            PostRows.store(this.posts, post.withStatus(command.status, now), isNew);
        });
        return this.show.handle();
    }
}
