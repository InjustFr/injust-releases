import type { StatsView } from '../../../../contract/views';
import type { PostRepository } from '../../../Domain/Publishing/PostRepository';
import { StatMatch } from '../../../Domain/Stats/StatMatch';
import type { StatsRepository } from '../../../Domain/Stats/StatsRepository';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { ShowStatsHandler } from '../ShowStats/ShowStatsHandler';
import { StatRematch } from '../StatRematch';
import type { UnmatchStatRow } from './UnmatchStatRow';

export class UnmatchStatRowHandler {
    constructor(
        private readonly catalog: CatalogReader,
        private readonly stats: StatsRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly show: ShowStatsHandler,
    ) {}

    handle(command: UnmatchStatRow): StatsView {
        this.transaction.run(() => {
            const row = this.stats.row(command.rowId);
            this.stats.removeAlias(row.source(), row.externalKey());
            const rows = this.stats.rowsWithKey(row.source(), row.externalKey());
            for (const sibling of rows) {
                sibling.settle({ match: StatMatch.None, songId: null, postKey: null });
            }
            StatRematch.run(rows, new CatalogIndex(this.catalog.snapshot()), this.today.date(), this.stats, this.posts, this.today.now());
        });
        return this.show.handle();
    }
}
