import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../Domain/PostRepository';
import type { Day } from '../../../Shared/Domain/Day';
import { newId } from '../../../Shared/Domain/Id';
import type { Instant } from '../../../Shared/Domain/Instant';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { PostRows, type ResolvedPost } from '../PostRows';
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
            const first = PostRows.resolve(command.first, plan, this.posts);
            const second = PostRows.resolve(command.second, plan, this.posts);
            const firstDay = this.dayOf(first, now);
            const secondDay = this.dayOf(second, now);
            this.move(first, secondDay, today, now);
            this.move(second, firstDay, today, now);
        });
        return this.show.handle();
    }

    private dayOf(resolved: ResolvedPost, now: Instant): Day {
        return resolved.planned?.day ?? PostRows.rowOf(resolved, () => newId<'Post'>(), now).post.day();
    }

    private move(resolved: ResolvedPost, day: Day, today: Day, now: Instant): void {
        const stepId = resolved.key.stepId();
        if (stepId !== null) {
            this.steps.change(stepId, resolved.planned?.day ?? null, { day }, now);
            return;
        }
        const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
        PostRows.store(this.posts, post.movedTo(day, today, now), isNew);
    }
}
