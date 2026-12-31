import { ConnectStatsHandler } from '../Stats/Application/ConnectStats/ConnectStatsHandler';
import { DisconnectStatsHandler } from '../Stats/Application/DisconnectStats/DisconnectStatsHandler';
import { RefreshStatsHandler } from '../Stats/Application/RefreshStats/RefreshStatsHandler';
import { SignInStatsHandler, type SignInStatsHandlers } from '../Stats/Application/SignInStats/SignInStatsHandler';
import type { SignInProvider } from '../Stats/Application/SignIn';
import type { StatsPlatform } from '../Stats/Application/StatsPlatform';
import { StatsConnectionViews } from '../Stats/Application/StatsConnectionViews';
import { UpdateStatsHandler } from '../Stats/Application/UpdateStats/UpdateStatsHandler';
import { InstagramPlatform } from '../Stats/Infrastructure/Http/InstagramPlatform';
import { LoopbackSignInServer } from '../Stats/Infrastructure/Http/LoopbackSignInServer';
import { TiktokPlatform } from '../Stats/Infrastructure/Http/TiktokPlatform';
import { YoutubePlatform } from '../Stats/Infrastructure/Http/YoutubePlatform';
import { StatSource } from '../Stats/Domain/StatSource';
import { cancelStatsSignInChannel } from '../Stats/Presentation/Ipc/CancelStatsSignInChannel';
import { startStatsSignInChannel } from '../Stats/Presentation/Ipc/StartStatsSignInChannel';
import { EffectiveLanguage } from '../Preferences/Application/EffectiveLanguage';
import { messagesFor } from '../Shared/Presentation/Window/i18n/messages';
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
    const { config, transaction, queue, changes, today, posts, catalog, stats, statsConnections, preferences } = shared;
    const platform = new InstagramPlatform(config.instagramUrl);
    const youtube = new YoutubePlatform(config.google);
    const tiktok = new TiktokPlatform(config.tiktok);
    const refreshStats = new RefreshStatsHandler(
        statsConnections,
        new Map<StatSource, StatsPlatform>([
            [StatSource.Instagram, platform],
            [StatSource.YoutubeShorts, youtube],
            [StatSource.TikTok, tiktok],
        ]),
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
    const connectionViews: StatsConnectionViews = new StatsConnectionViews(statsConnections, refreshStats, (source) =>
        source === StatSource.YoutubeShorts || source === StatSource.TikTok ? signInStats[source] : undefined,
    );
    const listener = new LoopbackSignInServer(() => {
        const language = EffectiveLanguage.of(preferences.get().language(), config.systemLanguages());
        return { language, ...messagesFor(language).signIn };
    });
    const signIn = (source: StatSource, provider: SignInProvider): SignInStatsHandler =>
        new SignInStatsHandler(
            source,
            statsConnections,
            provider,
            listener,
            { open: (url) => native.shell.openUrl(url) },
            native.secrets,
            queue,
            today,
            refreshStats,
            config.logger,
        );
    const signInStats: SignInStatsHandlers = {
        youtube_shorts: signIn(StatSource.YoutubeShorts, youtube),
        tiktok: signIn(StatSource.TikTok, tiktok),
    };
    const showStats = new ShowStatsHandler(catalog, stats, today, () => connectionViews.all());
    const statsFiles = new NodeStatsFileReader();
    return {
        refreshStats,
        connectionViews,
        connectStats: new ConnectStatsHandler(statsConnections, platform, native.secrets, queue, today, refreshStats, connectionViews),
        updateStats: new UpdateStatsHandler(refreshStats),
        disconnectStats: new DisconnectStatsHandler(statsConnections, refreshStats, connectionViews, signInStats),
        signInStats,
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
        startStatsSignInChannel(handlers.signInStats, handlers.connectionViews),
        cancelStatsSignInChannel(handlers.signInStats, handlers.connectionViews),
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
