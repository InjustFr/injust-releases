import type { PublishingView } from '../../../../contract/views';
import { Post } from '../../../Domain/Publishing/Post';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import { newId } from '../../../Domain/Shared/Id';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { AddPost } from './AddPost';

export class AddPostHandler {
    constructor(
        private readonly songs: SongRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: AddPost): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            if (command.songId !== null) {
                this.songs.get(command.songId);
            }
            this.posts.add(Post.added(newId<'Post'>(), command.day, command, command.status, today, now));
        });
        return this.show.handle();
    }
}
