import type { PublishingView } from '../../../../contract/views';
import { EmptyShoot } from '../../../Domain/Publishing/Exception/EmptyShoot';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { Shoot } from '../../../Domain/Publishing/Shoot';
import type { ShootRepository } from '../../../Domain/Publishing/ShootRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import { PostRecords } from '../PostRecords';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { MarkShoot } from './MarkShoot';

export class MarkShootHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly shoots: ShootRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
    ) {}

    handle(command: MarkShoot): PublishingView {
        if (command.keys.length === 0) {
            throw new EmptyShoot();
        }
        const now = this.today.now();
        const today = this.today.date();
        const shoot = Shoot.on(newId<'Shoot'>(), command.day, today, now);
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            this.shoots.add(shoot);
            for (const key of command.keys) {
                const resolved = PostRecords.resolve(key, plan, this.posts);
                const { post, isNew } = PostRecords.recordOf(resolved, () => newId<'Post'>(), now);
                PostRecords.store(this.posts, PostRecords.settled(post.shotIn(shoot.id(), now), resolved.slotDay), isNew);
            }
            this.shoots.removeUnused();
        });
        return this.show.handle();
    }
}
