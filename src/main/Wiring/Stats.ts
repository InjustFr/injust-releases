import { ConnectStatsHandler } from '../Stats/Application/ConnectStats/ConnectStatsHandler';
import { DisconnectStatsHandler } from '../Stats/Application/DisconnectStats/DisconnectStatsHandler';
import { RefreshStatsHandler } from '../Stats/Application/RefreshStats/RefreshStatsHandler';
import { StatsConnectionViews } from '../Stats/Application/StatsConnectionViews';
import { UpdateStatsHandler } from '../Stats/Application/UpdateStats/UpdateStatsHandler';
import { InstagramPlatform } from '../Stats/Infrastructure/Http/InstagramPlatform';
import { connectStatsChannel } from '../Stats/Presentation/Ipc/ConnectStatsChannel';
import { disconnectStatsChannel } from '../Stats/Presentation/Ipc/DisconnectStatsChannel';
import { updateStatsChannel } from '../Stats/Presentation/Ipc/UpdateStatsChannel';
import type { Native } from '../Shared/Presentation/Native/Native';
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

export function statsHandlers(shared: Adapters, native: Native) {
    const { config, transaction, queue, changes, today, posts, catalog, stats, statsConnections } = shared;
    const platform = new InstagramPlatform(config.instagramUrl);
    const refreshStats = new RefreshStatsHandler(
        statsConnections,
        platform,
        native.secrets,
        queue,
        transaction,
        catalog,
        stats,
        posts,
        today,
        config.clock,
        changes,
        config.logger,
    );
    const connectionViews = new StatsConnectionViews(statsConnections, refreshStats);
    const showStats = new ShowStatsHandler(catalog, stats, today, () => connectionViews.all());
    const statsFiles = new NodeStatsFileReader();
    return {
        refreshStats,
        connectionViews,
        connectStats: new ConnectStatsHandler(statsConnections, platform, native.secrets, queue, today, refreshStats, connectionViews),
        updateStats: new UpdateStatsHandler(refreshStats, connectionViews),
        disconnectStats: new DisconnectStatsHandler(statsConnections, refreshStats, connectionViews),
        previewStatsImport: new PreviewStatsImportHandler(statsFiles, catalog, stats, today),
        importStats: new ImportStatsHandler(statsFiles, catalog, stats, posts, transaction, today),
        deleteStatImport: new DeleteStatImportHandler(stats, catalog, posts, today, transaction, showStats),
        showStats,
        matchStatRow: new MatchStatRowHandler(catalog, stats, posts, transaction, today, showStats),
        unmatchStatRow: new UnmatchStatRowHandler(catalog, stats, posts, transaction, today, showStats),
        rematchStatRows: new RematchStatRowsHandler(catalog, stats, posts, transaction, today, showStats),
        showPromotionReview: new ShowPromotionReviewHandler(catalog, stats, today),
    };
}

export function statsChannels(handlers: ReturnType<typeof statsHandlers>): AnyChannel[] {
    return [
        connectStatsChannel(handlers.connectStats),
        updateStatsChannel(handlers.updateStats),
        disconnectStatsChannel(handlers.disconnectStats),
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
