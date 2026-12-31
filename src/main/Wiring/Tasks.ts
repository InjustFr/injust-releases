import { ApplyTaskJournalHandler } from '../Tasks/Application/ApplyTaskJournal/ApplyTaskJournalHandler';
import { ConfigureTaskSharingHandler } from '../Tasks/Application/ConfigureTaskSharing/ConfigureTaskSharingHandler';
import { PublishTaskFeedHandler } from '../Tasks/Application/PublishTaskFeed/PublishTaskFeedHandler';
import { SaveSuperProductivityPluginHandler } from '../Tasks/Application/SaveSuperProductivityPlugin/SaveSuperProductivityPluginHandler';
import { SyncMossyDewHandler } from '../Tasks/Application/SyncMossyDew/SyncMossyDewHandler';
import { TaskSync } from '../Tasks/Application/TaskSync';
import { TaskSharingViews } from '../Tasks/Application/TaskSharingViews';
import { LibraryPath } from '../Library/Domain/LibraryPath';
import { SqliteMossyDewLinkRepository } from '../Tasks/Infrastructure/Persistence/Sqlite/SqliteMossyDewLinkRepository';
import { BundledPluginArchive } from '../Tasks/Infrastructure/System/BundledPluginArchive';
import { HttpMossyDewApi } from '../Tasks/Infrastructure/Http/HttpMossyDewApi';
import type { MossyDewEndpoint } from '../Tasks/Infrastructure/Http/MossyDewRequest';
import { NodeJournalReader } from '../Tasks/Infrastructure/System/NodeJournalReader';
import { NodeTaskFeedStore } from '../Tasks/Infrastructure/System/NodeTaskFeedStore';
import { Sha256Digest } from '../Tasks/Infrastructure/System/Sha256Digest';
import { configureTaskSharingChannel } from '../Tasks/Presentation/Ipc/ConfigureTaskSharingChannel';
import { saveSpPluginChannel } from '../Tasks/Presentation/Ipc/SaveSpPluginChannel';
import { MessageCatalogueTitles } from '../Shared/Presentation/Window/i18n/MessageCatalogueTitles';
import type { ShowSessionHandler } from '../Preferences/Application/ShowSession/ShowSessionHandler';
import type { ShowSettingsHandler } from '../Overview/Application/ShowSettings/ShowSettingsHandler';
import type { AnyChannel } from '../Shared/Presentation/Ipc/Channel';
import type { Native } from '../Shared/Presentation/Native/Native';
import type { Adapters } from './Adapters';

export function tasksHandlers(shared: Adapters, showSession: ShowSessionHandler, showSettings: ShowSettingsHandler, native: Native) {
    const {
        config,
        database,
        transaction,
        preferences,
        today,
        backupStore,
        songs,
        plans,
        posts,
        shoots,
        catalog,
        sharing,
        taskScheduler,
        changes,
    } = shared;
    const titles = new MessageCatalogueTitles();
    const mossydew = (): MossyDewEndpoint | null => {
        const endpoint = sharing.find()?.mossydew() ?? null;
        const token = endpoint === null ? null : native.secrets.open(endpoint.token);
        return endpoint === null || token === null ? null : { url: endpoint.url, token };
    };
    const feedStore = new NodeTaskFeedStore(config.userDataDir);
    const journalReader = new NodeJournalReader(config.spBridgeDir);
    const pluginArchive = new BundledPluginArchive(config.pluginArchive);
    const publishTaskFeed = new PublishTaskFeedHandler(
        sharing,
        catalog,
        preferences,
        showSession,
        titles,
        new Sha256Digest(),
        feedStore,
        transaction,
        today,
        taskScheduler,
        config.logger,
    );
    const applyTaskJournal = new ApplyTaskJournalHandler(
        sharing,
        journalReader,
        catalog,
        plans,
        songs,
        posts,
        shoots,
        showSession,
        titles,
        transaction,
        today,
        changes,
        config.logger,
    );
    const mossydewLinks = new SqliteMossyDewLinkRepository(database);
    const syncMossyDew = new SyncMossyDewHandler(
        sharing,
        mossydewLinks,
        new HttpMossyDewApi(mossydew),
        publishTaskFeed,
        applyTaskJournal,
        transaction,
        today,
        taskScheduler,
        changes,
        config.logger,
    );
    const taskSync = new TaskSync(sharing, publishTaskFeed, applyTaskJournal, syncMossyDew);
    const taskSharingViews = new TaskSharingViews(sharing, feedStore, pluginArchive, applyTaskJournal, (path) =>
        LibraryPath.display(path, config.home),
    );
    return {
        handlers: {
            configureTaskSharing: new ConfigureTaskSharingHandler(sharing, mossydewLinks, taskSync, transaction, showSettings),
            saveSuperProductivityPlugin: new SaveSuperProductivityPluginHandler(pluginArchive, backupStore, showSession, titles),
            publishTaskFeed,
            applyTaskJournal,
            taskSync,
        },
        sharingView: () => taskSharingViews.view(),
    };
}

export function tasksChannels(handlers: ReturnType<typeof tasksHandlers>['handlers'], native: Native): AnyChannel[] {
    return [
        configureTaskSharingChannel(handlers.configureTaskSharing, native.secrets),
        saveSpPluginChannel(handlers.saveSuperProductivityPlugin, native.dialogs),
    ];
}
