import type { StatsView } from '../../../../contract/views';
import type { PostRepository } from '../../../Publishing/Domain/PostRepository';
import { StatMatch } from '../../Domain/StatMatch';
import type { StatsRepository } from '../../Domain/StatsRepository';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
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
                this.stats.saveRow(sibling);
            }
            StatRematch.run(rows, new CatalogIndex(this.catalog.snapshot()), this.today.date(), this.stats, this.posts, this.today.now());
        });
        return this.show.handle();
    }
}
