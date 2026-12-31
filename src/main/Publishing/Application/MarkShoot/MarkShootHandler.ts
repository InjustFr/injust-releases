import type { PublishingView } from '../../../../contract/views';
import { EmptyShoot } from '../../Domain/Exception/EmptyShoot';
import type { PostRepository } from '../../Domain/PostRepository';
import { Shoot } from '../../Domain/Shoot';
import type { ShootRepository } from '../../Domain/ShootRepository';
import { newId } from '../../../Shared/Domain/Id';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { PostRows } from '../PostRows';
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
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            const seriesId = Shoot.seriesOf(
                command.keys.map((key) => {
                    const { planned, record } = PostRows.resolve(key, plan, this.posts);
                    return planned === null ? (record?.seriesId() ?? null) : planned.seriesId;
                }),
            );
            const shoot = Shoot.on(newId<'Shoot'>(), command.day, seriesId, today, now);
            this.shoots.add(shoot);
            for (const key of command.keys) {
                const resolved = PostRows.resolve(key, plan, this.posts);
                const { post, isNew } = PostRows.rowOf(resolved, () => newId<'Post'>(), now);
                PostRows.store(this.posts, post.shotIn(shoot.id(), now), isNew);
            }
            this.shoots.removeUnused();
        });
        return this.show.handle();
    }
}
