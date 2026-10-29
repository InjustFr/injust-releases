import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { ShootRepository } from '../../../Domain/Publishing/ShootRepository';
import { VideoProgress } from '../../../Domain/Publishing/VideoProgress';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { SetVideoProgress } from './SetVideoProgress';

export class SetVideoProgressHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly shoots: ShootRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: SetVideoProgress): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            for (const key of command.keys) {
                const resolved = PostRecords.resolve(key, plan, this.posts);
                if (resolved.record === null && command.progress === VideoProgress.Unshot) {
                    continue;
                }
                const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
                PostRecords.store(this.posts, PostRecords.settled(post.withProgress(command.progress, now), resolved.slotDay), isNew);
            }
            this.shoots.removeUnused();
        });
        return this.show.handle();
    }
}
