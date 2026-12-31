import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { PostRepository } from '../../../Publishing/Domain/PostRepository';
import type { Today } from '../../../Shared/Application/Today';
import { StatFormats } from '../../Domain/StatFormat';
import { StatRematch } from '../StatRematch';
import type { StatsView } from '../../../../contract/views';
import { NotFound, NotFoundSubject } from '../../../Shared/Domain/Exception/NotFound';
import type { StatsRepository } from '../../Domain/StatsRepository';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowStatsHandler } from '../ShowStats/ShowStatsHandler';
import type { DeleteStatImport } from './DeleteStatImport';

export class DeleteStatImportHandler {
    constructor(
        private readonly stats: StatsRepository,
        private readonly catalog: CatalogReader,
        private readonly posts: PostRepository,
        private readonly today: Today,
        private readonly transaction: Transaction,
        private readonly show: ShowStatsHandler,
    ) {}

    handle(command: DeleteStatImport): StatsView {
        this.transaction.run(() => {
            for (const id of command.importIds) {
                if (!this.stats.hasImport(id)) {
                    throw new NotFound(NotFoundSubject.StatImport, id);
                }
            }
            const fetched = new Set(
                this.stats
                    .imports()
                    .filter((summary) => command.importIds.includes(summary.id) && StatFormats.isFetched(summary.format))
                    .map((summary) => StatFormats.sourceOf(summary.format)),
            );
            this.stats.removeImports(command.importIds);
            for (const source of fetched) {
                StatRematch.unmatched(
                    source,
                    new CatalogIndex(this.catalog.snapshot()),
                    this.today.date(),
                    this.stats,
                    this.posts,
                    this.today.now(),
                );
            }
        });
        return this.show.handle();
    }
}
