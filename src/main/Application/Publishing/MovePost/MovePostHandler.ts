import type { PostChangeView, PostDayView } from '../../../../contract/views';
import { PlanQueue } from '../../../Domain/Publishing/PlanQueue';
import type { Post } from '../../../Domain/Publishing/Post';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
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
        let first: PostChangeView['series'] = null;
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            const resolved = PostRows.resolve(command.key, index.publishing(today), this.posts);
            const stepId = command.key.stepId();
            if (stepId !== null) {
                days.push({ key: command.key.toString(), day: (resolved.planned?.day ?? command.day).toString() });
                this.steps.change(stepId, resolved.planned?.day ?? null, { day: command.day }, now);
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
                    const earlier = new Set(
                        rows
                            .filter(
                                (row) =>
                                    row.isBlank() &&
                                    row.slot()?.seriesId() === episodeOf &&
                                    !row.day().isBefore(today) &&
                                    row.day().isBefore(command.day),
                            )
                            .map((row) => row.id()),
                    );
                    for (const row of this.posts.all()) {
                        if (earlier.has(row.id())) {
                            this.posts.save(row.kept(now));
                        }
                    }
                    first = { id: series.id(), firstOn: before.toString() };
                }
            }
            this.fill.handle();
            const others = rows.filter((row) => row.id() !== post.id());
            days.push({ key: post.key().toString(), day: post.day().toString() }, ...PostShifts.changed(this.posts, others));
        });
        return { ...this.show.handle(), key: null, days, series: first };
    }
}
