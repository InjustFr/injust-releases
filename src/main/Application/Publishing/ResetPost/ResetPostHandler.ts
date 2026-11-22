import type { PublishingView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import type { Transaction } from '../../Transaction';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { ResetPost } from './ResetPost';

export class ResetPostHandler {
    constructor(
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: ResetPost): PublishingView {
        this.transaction.run(() => {
            const record = command.key.isSlot() || command.key.isStep() ? this.posts.bySlot(command.key) : null;
            if (record !== null) {
                this.posts.remove(record.id());
            }
        });
        return this.show.handle();
    }
}
