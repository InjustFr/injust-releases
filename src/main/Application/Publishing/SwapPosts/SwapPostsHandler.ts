import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { Day } from '../../../Domain/Shared/Day';
import { newId } from '../../../Domain/Shared/Id';
import type { Instant } from '../../../Domain/Shared/Instant';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords, type ResolvedPost } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StepVideos } from '../StepVideos';
import type { SwapPosts } from './SwapPosts';

export class SwapPostsHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
        private readonly steps: StepVideos,
    ) {}

    handle(command: SwapPosts): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            const first = PostRecords.resolve(command.first, plan, this.posts);
            const second = PostRecords.resolve(command.second, plan, this.posts);
            const firstDay = this.dayOf(first, now);
            const secondDay = this.dayOf(second, now);
            this.move(first, secondDay, today, now);
            this.move(second, firstDay, today, now);
        });
        return this.show.handle();
    }

    private dayOf(resolved: ResolvedPost, now: Instant): Day {
        return resolved.planned?.day ?? PostRecords.recordOf(resolved, () => newId<'Post'>(), now).post.day();
    }

    private move(resolved: ResolvedPost, day: Day, today: Day, now: Instant): void {
        const stepId = resolved.key.stepId();
        if (stepId !== null) {
            this.steps.change(stepId, resolved.planned?.day ?? null, { day }, now);
            return;
        }
        const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
        PostRecords.store(this.posts, post.movedTo(day, resolved.slotDay, today, now), isNew);
    }
}
