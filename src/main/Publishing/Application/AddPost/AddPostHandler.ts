import type { PostChangeView } from '../../../../contract/views';
import type { ClipRepository } from '../../Domain/ClipRepository';
import { PlanQueue } from '../../Domain/PlanQueue';
import { Post } from '../../Domain/Post';
import type { PostRepository } from '../../Domain/PostRepository';
import type { SeriesRepository } from '../../Domain/SeriesRepository';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import { newId } from '../../../Shared/Domain/Id';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { FillPlanHandler } from '../FillPlan/FillPlanHandler';
import { FootageViews } from '../FootageViews';
import { pickClips } from '../PickClip/PickClipHandler';
import { PostShifts } from '../PostShifts';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { StepVideos } from '../StepVideos';
import type { AddPost } from './AddPost';

export class AddPostHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
        private readonly reader: CatalogReader,
        private readonly clips: ClipRepository,
        private readonly series: SeriesRepository,
        private readonly steps: StepVideos,
        private readonly fill: FillPlanHandler,
    ) {}

    handle(command: AddPost): PostChangeView {
        const now = this.today.now();
        const today = this.today.date();
        let days: PostChangeView['days'] = [];
        let key = '';
        let left: PostChangeView['left'] = null;
        this.transaction.run(() => {
            if (command.songId !== null) {
                this.songs.get(command.songId);
            }
            if (command.seriesId !== null) {
                this.series.get(command.seriesId);
            }
            const post = Post.added(newId<'Post'>(), command.day, command, command.status, today, now);
            key = post.key().toString();
            const rows = this.posts.all();
            if (command.days === undefined) {
                const queue = PlanQueue.of(rows, today);
                const shift = PlanQueue.isInQueue(post, today)
                    ? PlanQueue.move(queue, null, post.day(), PostShifts.nextOnGrid(this.reader.snapshot().publishing))
                    : { days: new Map(), deleted: [] };
                PostShifts.apply(this.posts, rows, shift, now);
            }
            this.posts.add(post);
            if (command.days !== undefined) {
                PostShifts.restore(this.posts, this.steps, this.clips, command.days, now);
            }
            if (command.clipIds.length > 0) {
                const index = new CatalogIndex(this.reader.snapshot());
                pickClips(
                    new FootageViews(index, index.publishing(today), today),
                    index,
                    this.clips,
                    this.posts,
                    command.clipIds,
                    post.key(),
                    now,
                );
            }
            if (command.days === undefined) {
                this.fill.handle();
                days = PostShifts.changed(this.posts, rows);
                left = PostShifts.state(this.posts.get(post.id()));
            }
        });
        return { ...this.show.handle(), key, left, days, series: null };
    }
}
