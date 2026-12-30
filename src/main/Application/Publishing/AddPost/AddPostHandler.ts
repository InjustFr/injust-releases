import type { PostChangeView } from '../../../../contract/views';
import type { ClipRepository } from '../../../Domain/Publishing/ClipRepository';
import { PlanQueue } from '../../../Domain/Publishing/PlanQueue';
import { Post } from '../../../Domain/Publishing/Post';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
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
                PostShifts.restore(this.posts, this.steps, command.days, now);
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
            }
        });
        return { ...this.show.handle(), key, days, series: null };
    }
}
