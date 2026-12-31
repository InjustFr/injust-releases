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
            const target = command.remove;
            const removed = target === null ? undefined : this.posts.all().find((post) => post.key().equals(target));
            if (removed !== undefined) {
                this.posts.remove(removed.id());
                this.clips.releasePicks(removed.key(), now);
            }
            PostShifts.restore(this.posts, this.steps, command.days, now);
            if (command.series !== null) {
                const series = this.series.get(command.series.id);
                series.reanchor(command.series.firstOn, this.today.date(), now);
                this.series.save(series);
            }
        });
        return this.show.handle();
    }
}
