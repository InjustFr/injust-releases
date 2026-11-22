import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StepVideos } from '../StepVideos';
import type { MovePost } from './MovePost';

export class MovePostHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
        private readonly steps: StepVideos,
    ) {}

    handle(command: MovePost): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const resolved = PostRecords.resolve(command.key, new CatalogIndex(this.reader.snapshot()).publishing(today), this.posts);
            const stepId = command.key.stepId();
            if (stepId !== null) {
                this.steps.change(stepId, resolved.planned?.day ?? null, { day: command.day }, now);
                return;
            }
            const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
            PostRecords.store(this.posts, post.movedTo(command.day, resolved.slotDay, today, now), isNew);
        });
        return this.show.handle();
    }
}
