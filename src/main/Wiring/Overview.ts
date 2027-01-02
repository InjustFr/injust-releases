import type { ShowReleaseSheetHandler } from '../Distribution/Application/ShowReleaseSheet/ShowReleaseSheetHandler';
import type { AppInfo } from '../Shared/Application/AppInfo';
import { ListReleasesHandler } from '../Overview/Application/ListReleases/ListReleasesHandler';
import { ShowReleaseHandler } from '../Overview/Application/ShowRelease/ShowReleaseHandler';
import { ScanLinkSuggestionsHandler } from '../Overview/Application/ScanLinkSuggestions/ScanLinkSuggestionsHandler';
import { ShowNextHandler } from '../Overview/Application/ShowNext/ShowNextHandler';
import type { ShowSessionHandler } from '../Preferences/Application/ShowSession/ShowSessionHandler';
import { ShowSettingsHandler } from '../Overview/Application/ShowSettings/ShowSettingsHandler';
import { ListSongsHandler } from '../Overview/Application/ListSongs/ListSongsHandler';
import { ShowSongHandler } from '../Overview/Application/ShowSong/ShowSongHandler';
import { SqliteDatabaseFacts } from '../Data/Infrastructure/Persistence/Sqlite/SqliteDatabaseFacts';
import { listReleasesChannel } from '../Overview/Presentation/Ipc/ListReleasesChannel';
import { showReleaseChannel } from '../Overview/Presentation/Ipc/ShowReleaseChannel';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import { scanLinkSuggestionsChannel } from '../Overview/Presentation/Ipc/ScanLinkSuggestionsChannel';
import { showNextChannel } from '../Overview/Presentation/Ipc/ShowNextChannel';
import { showSettingsChannel } from '../Overview/Presentation/Ipc/ShowSettingsChannel';
import { listSongsChannel } from '../Overview/Presentation/Ipc/ListSongsChannel';
import { showSongChannel } from '../Overview/Presentation/Ipc/ShowSongChannel';
import type { StatsConnectionView, TaskSharingView } from '../../contract/views';
import type { Adapters } from './Adapters';

export function overviewHandlers(
    shared: Adapters,
    showSession: ShowSessionHandler,
    showReleaseSheet: ShowReleaseSheetHandler,
    taskSharing: () => TaskSharingView,
    statsConnections: () => StatsConnectionView[],
) {
    const { config, database, preferences, today, roots, catalog, probe, reader, stats, walker } = shared;
    const app: AppInfo = { versions: config.versions, userDataDir: config.userDataDir, home: config.home };
    const showSong = new ShowSongHandler(catalog, reader, today, stats);
    const showRelease = new ShowReleaseHandler(catalog, reader, today, stats, showReleaseSheet);
    const showSettings = new ShowSettingsHandler(
        showSession,
        preferences,
        new SqliteDatabaseFacts(database),
        today,
        app,
        config.systemLanguages,
        taskSharing,
        statsConnections,
    );
    return {
        showSettings,
        listReleases: new ListReleasesHandler(catalog, reader, today),
        showRelease,
        listSongs: new ListSongsHandler(catalog, today, stats),
        showSong,
        showNext: new ShowNextHandler(catalog, reader, today),
        scanLinkSuggestions: new ScanLinkSuggestionsHandler(roots, catalog, walker, reader, probe, preferences),
    };
}

export function overviewChannels(handlers: ReturnType<typeof overviewHandlers>): AnyChannel[] {
    return [
        showSettingsChannel(handlers.showSettings),
        listReleasesChannel(handlers.listReleases),
        showReleaseChannel(handlers.showRelease),
        listSongsChannel(handlers.listSongs),
        showSongChannel(handlers.showSong),
        showNextChannel(handlers.showNext),
        scanLinkSuggestionsChannel(handlers.scanLinkSuggestions),
    ];
}
