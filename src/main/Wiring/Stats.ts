import { DeleteStatImportHandler } from '../Stats/Application/DeleteStatImport/DeleteStatImportHandler';
import { ImportStatsHandler } from '../Stats/Application/ImportStats/ImportStatsHandler';
import { MatchStatRowHandler } from '../Stats/Application/MatchStatRow/MatchStatRowHandler';
import { PreviewStatsImportHandler } from '../Stats/Application/PreviewStatsImport/PreviewStatsImportHandler';
import { RematchStatRowsHandler } from '../Stats/Application/RematchStatRows/RematchStatRowsHandler';
import { ShowPromotionReviewHandler } from '../Stats/Application/ShowPromotionReview/ShowPromotionReviewHandler';
import { ShowStatsHandler } from '../Stats/Application/ShowStats/ShowStatsHandler';
import { UnmatchStatRowHandler } from '../Stats/Application/UnmatchStatRow/UnmatchStatRowHandler';
import { NodeStatsFileReader } from '../Stats/Infrastructure/Files/NodeStatsFileReader';
import { deleteStatImportChannel } from '../Stats/Presentation/Ipc/DeleteStatImportChannel';
import { importStatsChannel } from '../Stats/Presentation/Ipc/ImportStatsChannel';
import { matchStatRowChannel } from '../Stats/Presentation/Ipc/MatchStatRowChannel';
import { previewStatsImportChannel } from '../Stats/Presentation/Ipc/PreviewStatsImportChannel';
import { rematchStatRowsChannel } from '../Stats/Presentation/Ipc/RematchStatRowsChannel';
import { showPromotionReviewChannel } from '../Stats/Presentation/Ipc/ShowPromotionReviewChannel';
import { showStatsChannel } from '../Stats/Presentation/Ipc/ShowStatsChannel';
import { unmatchStatRowChannel } from '../Stats/Presentation/Ipc/UnmatchStatRowChannel';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import type { Adapters } from './Adapters';

export function statsHandlers(shared: Adapters) {
    const { transaction, today, posts, catalog, stats } = shared;
    const showStats = new ShowStatsHandler(catalog, stats, today);
    const statsFiles = new NodeStatsFileReader();
    return {
        previewStatsImport: new PreviewStatsImportHandler(statsFiles, catalog, stats, today),
        importStats: new ImportStatsHandler(statsFiles, catalog, stats, posts, transaction, today),
        deleteStatImport: new DeleteStatImportHandler(stats, transaction, showStats),
        showStats,
        matchStatRow: new MatchStatRowHandler(catalog, stats, posts, transaction, today, showStats),
        unmatchStatRow: new UnmatchStatRowHandler(catalog, stats, posts, transaction, today, showStats),
        rematchStatRows: new RematchStatRowsHandler(catalog, stats, posts, transaction, today, showStats),
        showPromotionReview: new ShowPromotionReviewHandler(catalog, stats, today),
    };
}

export function statsChannels(handlers: ReturnType<typeof statsHandlers>): AnyChannel[] {
    return [
        previewStatsImportChannel(handlers.previewStatsImport),
        importStatsChannel(handlers.importStats),
        deleteStatImportChannel(handlers.deleteStatImport),
        showStatsChannel(handlers.showStats),
        matchStatRowChannel(handlers.matchStatRow),
        unmatchStatRowChannel(handlers.unmatchStatRow),
        rematchStatRowsChannel(handlers.rematchStatRows),
        showPromotionReviewChannel(handlers.showPromotionReview),
    ];
}
