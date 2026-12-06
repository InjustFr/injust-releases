import type { PublishingView } from '../../../../contract/views';
import type { ClipRepository } from '../../../Domain/Publishing/ClipRepository';
import { Post } from '../../../Domain/Publishing/Post';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SeriesRepository } from '../../../Domain/Publishing/SeriesRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { FootageViews } from '../FootageViews';
import { pickClips } from '../PickClip/PickClipHandler';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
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
    ) {}

    handle(command: AddPost): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            if (command.songId !== null) {
                this.songs.get(command.songId);
            }
            if (command.seriesId !== null) {
                this.series.get(command.seriesId);
            }
            const post = Post.added(newId<'Post'>(), command.day, command, command.status, today, now);
            this.posts.add(post);
            if (command.clipIds.length > 0) {
                const index = new CatalogIndex(this.reader.snapshot());
                pickClips(new FootageViews(index, index.publishing(today), today), index, this.clips, command.clipIds, post.key(), now);
            }
        });
        return this.show.handle();
    }
}
