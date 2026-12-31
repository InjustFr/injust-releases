import type { PostChangeView, PostDayView } from '../../../../contract/views';
import { PlanQueue } from '../../Domain/PlanQueue';
import type { Post } from '../../Domain/Post';
import type { PostRepository } from '../../Domain/PostRepository';
import type { SeriesRepository } from '../../Domain/SeriesRepository';
import { newId } from '../../../Shared/Domain/Id';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { FillPlanHandler } from '../FillPlan/FillPlanHandler';
import { PostRows } from '../PostRows';
import { PostShifts } from '../PostShifts';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StepVideos } from '../StepVideos';
import type { MovePost } from './MovePost';

export class MovePostHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly series: SeriesRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
        private readonly steps: StepVideos,
        private readonly fill: FillPlanHandler,
    ) {}

    handle(command: MovePost): PostChangeView {
        const now = this.today.now();
        const today = this.today.date();
        const days: PostDayView[] = [];
        const restarted: { of: { id: string; firstOn: string } | null; earlier: readonly Post[] } = { of: null, earlier: [] };
        let kept: PostDayView[] = [];
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            const resolved = PostRows.resolve(command.key, index.publishing(today), this.posts);
            const stepId = command.key.stepId();
            if (stepId !== null) {
                this.steps.change(stepId, resolved.planned?.day ?? null, { day: command.day }, now);
                const state = this.steps.state(stepId);
                days.push({
                    key: command.key.toString(),
                    day: (resolved.planned?.day ?? command.day).toString(),
                    left: { day: (state.day ?? command.day).toString(), status: state.status },
                    blankAsOf: null,
                });
                return;
            }
            const { post } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
            const moved = post.movedTo(command.day, today, now);
            const rows = this.posts.all();
            const episodeOf = post.slot()?.seriesId() === post.seriesId() ? post.seriesId() : null;
            const several = episodeOf !== null && this.series.get(episodeOf).hasSeveralVideos();
            const stays = (row: Post): boolean => several && row.id() !== post.id() && row.slot()?.seriesId() === episodeOf;
            const queue = PlanQueue.of(
                rows.filter((row) => !stays(row)),
                today,
            );
            const shift = queue.some((row) => row.id === post.id())
                ? PlanQueue.move(queue, post.id(), command.day, PostShifts.nextOnGrid(index.publishingSettings))
                : { days: new Map(), deleted: [] };
            this.posts.save(moved);
            PostShifts.apply(this.posts, rows, shift, now);
            if (episodeOf !== null && !several && !command.day.isBefore(today) && episodeOf !== index.rhythmSeriesId) {
                const series = this.series.get(episodeOf);
                const before = series.cadence()?.first ?? null;
                series.reanchor(command.day, today, now);
                if (before !== null && !before.equals(series.cadence()?.first ?? before)) {
                    this.series.save(series);
                    const earlier = rows.filter(
                        (row) =>
                            row.id() !== post.id() &&
                            row.isBlank() &&
                            row.slot()?.seriesId() === episodeOf &&
                            !row.day().isBefore(today) &&
                            row.day().isBefore(command.day),
                    );
                    const ids = new Set(earlier.map((row) => row.id()));
                    for (const row of this.posts.all()) {
                        if (ids.has(row.id())) {
                            this.posts.save(row.kept(now));
                        }
                    }
                    restarted.of = { id: series.id(), firstOn: before.toString() };
                    restarted.earlier = earlier;
                }
            }
            this.fill.handle();
            const others = rows.filter((row) => row.id() !== post.id());
            const after = new Map(this.posts.all().map((row) => [row.id(), row]));
            const left = after.get(post.id()) ?? moved;
            days.push(PostShifts.view(post, left, post.isBlank() ? left.updatedAt() : null), ...PostShifts.changed(this.posts, others));
            kept = restarted.earlier.map((row) => {
                const leftRow = after.get(row.id()) ?? row;
                return PostShifts.view(row, leftRow, leftRow.updatedAt());
            });
        });
        const series = restarted.of === null ? null : { ...restarted.of, kept };
        return { ...this.show.handle(), key: null, left: null, days, series };
    }
}
