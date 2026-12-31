import type { StatsView } from '../../../../contract/views';
import { NotFound, NotFoundSubject } from '../../../Shared/Domain/Exception/NotFound';
import type { StatsRepository } from '../../Domain/StatsRepository';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ShowStatsHandler } from '../ShowStats/ShowStatsHandler';
import type { DeleteStatImport } from './DeleteStatImport';

export class DeleteStatImportHandler {
    constructor(
        private readonly stats: StatsRepository,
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
            this.stats.removeImports(command.importIds);
        });
        return this.show.handle();
    }
}
