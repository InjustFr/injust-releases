import { PlanFill } from '../../../Domain/Publishing/PlanFill';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { newId } from '../../../Domain/Shared/Id';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';

export class FillPlanHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    handle(): void {
        const now = this.today.now();
        this.transaction.run(() => {
            const input = new CatalogIndex(this.reader.snapshot()).planInput(this.today.date());
            const filled = PlanFill.run({ ...input, now, newId: () => newId<'Post'>() });
            for (const id of filled.remove) {
                this.posts.remove(id);
            }
            for (const post of filled.save) {
                this.posts.save(post);
            }
            for (const post of filled.create) {
                this.posts.add(post);
            }
        });
    }
}
