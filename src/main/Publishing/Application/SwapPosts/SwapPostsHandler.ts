import type { PostChangeView, PostDayView } from '../../../../contract/views';
import type { Post } from '../../Domain/Post';
import type { PostRepository } from '../../Domain/PostRepository';
import type { Day } from '../../../Shared/Domain/Day';
import { newId } from '../../../Shared/Domain/Id';
import type { Instant } from '../../../Shared/Domain/Instant';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { FillPlanHandler } from '../FillPlan/FillPlanHandler';
import { PostRows, type ResolvedPost } from '../PostRows';
import { PostShifts } from '../PostShifts';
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
        private readonly fill: FillPlanHandler,
    ) {}

    handle(command: SwapPosts): PostChangeView {
        const now = this.today.now();
        const today = this.today.date();
        const days: PostDayView[] = [];
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            const first = PostRows.resolve(command.first, plan, this.posts);
            const second = PostRows.resolve(command.second, plan, this.posts);
            const firstDay = this.dayOf(first, now);
            const secondDay = this.dayOf(second, now);
            const rows = this.posts.all();
            const swapped = [first, second].map((resolved) => ({
                resolved,
                before: PostRows.rowOf(resolved, () => newId<'Post'>(), now).post,
            }));
            this.move(first, secondDay, today, now);
            this.move(second, firstDay, today, now);
            this.fill.handle();
            const keys = new Set([first, second].map((resolved) => resolved.key.toString()));
            days.push(
                ...swapped.map(({ resolved, before }) => this.entry(resolved, before, now)),
                ...PostShifts.changed(
                    this.posts,
                    rows.filter((row) => !keys.has(row.key().toString())),
                ),
            );
        });
        return { ...this.show.handle(), key: null, left: null, days, series: null };
    }

    private entry(resolved: ResolvedPost, before: Post, now: Instant): PostDayView {
        const stepId = resolved.key.stepId();
        if (stepId !== null) {
            const state = this.steps.state(stepId);
            const day = this.dayOf(resolved, now);
            return {
                key: resolved.key.toString(),
                day: day.toString(),
                left: { day: (state.day ?? day).toString(), status: state.status },
                blankAsOf: null,
            };
        }
        const after = this.posts.all().find((post) => post.key().equals(resolved.key)) ?? before;
        return PostShifts.view(before, after, before.isBlank() ? after.updatedAt() : null);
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
