import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { EditPost } from './EditPost';

export class EditPostHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: EditPost): PublishingView {
        const now = this.today.now();
        const today = this.today.date();
        this.transaction.run(() => {
            const index = new CatalogIndex(this.reader.snapshot());
            if (command.songId !== null) {
                index.song(command.songId);
            }
            const resolved = PostRecords.resolve(command.key, index.publishing(today), this.posts);
            const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
            let edited = post.edited(command, now);
            if (command.day !== null) {
                edited = edited.movedTo(command.day, resolved.slotDay, today, now);
            }
            if (command.status !== null) {
                edited = PostRecords.settled(edited.withStatus(command.status, now), resolved.slotDay);
            }
            PostRecords.store(this.posts, edited, isNew);
        });
        return this.show.handle();
    }
}
