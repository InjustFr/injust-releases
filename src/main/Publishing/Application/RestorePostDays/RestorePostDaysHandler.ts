import type { PublishingView } from '../../../../contract/views';
import type { ClipRepository } from '../../Domain/ClipRepository';
import type { PostRepository } from '../../Domain/PostRepository';
import type { SeriesRepository } from '../../Domain/SeriesRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { PostShifts } from '../PostShifts';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StepVideos } from '../StepVideos';
import type { RestorePostDays } from './RestorePostDays';

export class RestorePostDaysHandler {
    constructor(
        private readonly posts: PostRepository,
        private readonly series: SeriesRepository,
        private readonly clips: ClipRepository,
        private readonly steps: StepVideos,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: RestorePostDays): PublishingView {
        const now = this.today.now();
        this.transaction.run(() => {
            const [moved] = command.days;
            const series =
                moved !== undefined && PostShifts.isAsLeft(this.posts, this.steps, moved.key, moved.left) ? command.series : null;
            const stays = new Set(series === null ? command.series?.kept.map((entry) => entry.key.toString()) : []);
            const days = command.days.filter((entry) => !stays.has(entry.key.toString()));
            const target = command.remove;
            if (target !== null && PostShifts.isAsLeft(this.posts, this.steps, target.key, target.left)) {
                const removed = this.posts.all().find((post) => post.key().equals(target.key));
                if (removed !== undefined) {
                    this.posts.remove(removed.id());
                    this.clips.releasePicks(removed.key(), now);
                }
            }
            PostShifts.restore(this.posts, this.steps, this.clips, [...days, ...(series?.kept ?? [])], now);
            if (series !== null) {
                const restored = this.series.get(series.id);
                restored.reanchor(series.firstOn, this.today.date(), now);
                this.series.save(restored);
            }
        });
        return this.show.handle();
    }
}
