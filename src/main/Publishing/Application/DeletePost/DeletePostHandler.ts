import type { PostChangeView } from '../../../../contract/views';
import type { ClipRepository } from '../../Domain/ClipRepository';
import { GeneratedPostNotDeletable } from '../../Domain/Exception/GeneratedPostNotDeletable';
import { PlanQueue } from '../../Domain/PlanQueue';
import type { PostRepository } from '../../Domain/PostRepository';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { FillPlanHandler } from '../FillPlan/FillPlanHandler';
import { PostRows } from '../PostRows';
import { PostShifts } from '../PostShifts';
import type { ShowPublishingHandler } from '../ShowPublishing/ShowPublishingHandler';
import type { DeletePost } from './DeletePost';

export class DeletePostHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowPublishingHandler,
        private readonly clips: ClipRepository,
        private readonly fill: FillPlanHandler,
    ) {}

    handle(command: DeletePost): PostChangeView {
        const now = this.today.now();
        const today = this.today.date();
        let days: PostChangeView['days'] = [];
        this.transaction.run(() => {
            const plan = new CatalogIndex(this.reader.snapshot()).publishing(today);
            const { record } = PostRows.resolve(command.key, plan, this.posts);
            if (!record?.isAdded()) {
                throw new GeneratedPostNotDeletable();
            }
            const rows = this.posts.all();
            const queue = PlanQueue.of(rows, today);
            const shift = PlanQueue.remove(queue, record.id());
            this.posts.remove(record.id());
            this.clips.releasePicks(record.key(), now);
            PostShifts.apply(this.posts, rows, shift, now);
            this.fill.handle();
            days = PostShifts.changed(this.posts, rows);
        });
        return { ...this.show.handle(), key: null, left: null, days, series: null };
    }
}
