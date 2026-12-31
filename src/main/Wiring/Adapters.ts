import { SqliteContributorRepository } from '../Credits/Infrastructure/Persistence/Sqlite/SqliteContributorRepository';
import { SqliteSongCreditsRepository } from '../Credits/Infrastructure/Persistence/Sqlite/SqliteSongCreditsRepository';
import { SqliteSeriesRepository } from '../Publishing/Infrastructure/Persistence/Sqlite/SqliteSeriesRepository';
import { SqliteShootRepository } from '../Publishing/Infrastructure/Persistence/Sqlite/SqliteShootRepository';
import { SqliteClipRepository } from '../Publishing/Infrastructure/Persistence/Sqlite/SqliteClipRepository';
import { SqlitePostRepository } from '../Publishing/Infrastructure/Persistence/Sqlite/SqlitePostRepository';
import { SqliteSongPromotionRepository } from '../Publishing/Infrastructure/Persistence/Sqlite/SqliteSongPromotionRepository';
import { TaskSharingScheduler } from '../Tasks/Application/TaskSharingScheduler';
import type { Instant } from '../Shared/Domain/Instant';
import { SqliteTaskSharingRepository } from '../Tasks/Infrastructure/Persistence/Sqlite/SqliteTaskSharingRepository';
import { CommandQueue } from '../Shared/Presentation/Ipc/CommandQueue';
import { SqliteStatsConnectionRepository } from '../Stats/Infrastructure/Persistence/Sqlite/SqliteStatsConnectionRepository';
import { SqliteStatsRepository } from '../Stats/Infrastructure/Persistence/Sqlite/SqliteStatsRepository';
import type { TiktokAddresses } from '../Stats/Infrastructure/Http/TiktokPlatform';
import type { GoogleAddresses } from '../Stats/Infrastructure/Http/YoutubePlatform';
import type { Licence } from '../../contract/channels';
import type { Versions } from '../Shared/Application/AppInfo';
import { SingleFamilies } from '../Catalog/Application/SingleFamilies';
import { RepositoryLinkTargets } from '../Publishing/Application/RepositoryLinkTargets';
import { SongFinalMasters } from '../Studio/Application/SongFinalMasters';
import type { Clock } from '../Shared/Application/Clock';
import { BackupScheduler } from '../Data/Application/BackupScheduler';
import { FileLinkPresenter } from '../Library/Application/FileLinkPresenter';
import { FolderWalker } from '../Library/Application/FolderWalker';
import { LinkReader } from '../Library/Application/LinkReader';
import { LinkWriter } from '../Library/Application/LinkWriter';
import type { Logger } from '../Shared/Application/Logger';
import type { SystemLanguages } from '../Shared/Application/SystemLanguages';
import { Today } from '../Shared/Application/Today';
import type { UrlSchemes } from '../Shared/Application/UrlSchemes';
import { NodeBackupStore } from '../Data/Infrastructure/Backup/NodeBackupStore';
import { CachedFileProbe } from '../Library/Infrastructure/Files/CachedFileProbe';
import { NodeFileSystem } from '../Library/Infrastructure/Files/NodeFileSystem';
import { SqliteCatalogReader } from '../Publishing/Infrastructure/Persistence/Sqlite/SqliteCatalogReader';
import type { SqliteDatabase } from '../Shared/Infrastructure/Persistence/Sqlite/SqliteDatabase';
import { SqliteFileLinkRepository } from '../Library/Infrastructure/Persistence/Sqlite/SqliteFileLinkRepository';
import { SqliteLibraryRootRepository } from '../Library/Infrastructure/Persistence/Sqlite/SqliteLibraryRootRepository';
import { SqliteLinkPaths } from '../Library/Infrastructure/Persistence/Sqlite/SqliteLinkPaths';
import { SqlitePlanRepository } from '../Planning/Infrastructure/Persistence/Sqlite/SqlitePlanRepository';
import { SqlitePreferencesRepository } from '../Preferences/Infrastructure/Persistence/Sqlite/SqlitePreferencesRepository';
import { SqliteReleaseLinks } from '../Catalog/Infrastructure/Persistence/Sqlite/SqliteReleaseLinks';
import { SqliteReleaseRepository } from '../Catalog/Infrastructure/Persistence/Sqlite/SqliteReleaseRepository';
import { SqliteSongRepository } from '../Studio/Infrastructure/Persistence/Sqlite/SqliteSongRepository';
import { SqliteTransaction } from '../Shared/Infrastructure/Persistence/Sqlite/SqliteTransaction';

export interface KernelConfig {
    userDataDir: string;
    home: string;
    clock: Clock;
    appVersion: string;
    versions: Versions;
    systemLanguages: SystemLanguages;
    urlSchemes: UrlSchemes;
    logger: Logger;
    licences: Readonly<Record<Licence, string>>;
    spBridgeDir: string;
    instagramUrl: string;
    google: GoogleAddresses;
    tiktok: TiktokAddresses;
    pluginArchive: string;
}

export function adapters(config: KernelConfig, database: SqliteDatabase) {
    const transaction = new SqliteTransaction(database);
    const queue = new CommandQueue();
    const preferences = new SqlitePreferencesRepository(database);
    const today = new Today(config.clock);
    const backupScheduler = new BackupScheduler(() => preferences.get().backup().enabled, preferences.get().lastBackupAt());
    const backupStore = new NodeBackupStore();
    const songs = new SqliteSongRepository(database);
    const releases = new SqliteReleaseRepository(database);
    const plans = new SqlitePlanRepository(database);
    const linkPaths = new SqliteLinkPaths(database);
    const links = new SqliteFileLinkRepository(database);
    const roots = new SqliteLibraryRootRepository(database);
    const posts = new SqlitePostRepository(database);
    const promotions = new SqliteSongPromotionRepository(database);
    const contributors = new SqliteContributorRepository(database);
    const credits = new SqliteSongCreditsRepository(database);
    const clips = new SqliteClipRepository(database);
    const shoots = new SqliteShootRepository(database);
    const seriesRepository = new SqliteSeriesRepository(database);
    const catalog = new SqliteCatalogReader(
        releases,
        songs,
        plans,
        links,
        roots,
        posts,
        promotions,
        preferences,
        config.clock,
        contributors,
        credits,
        clips,
        shoots,
        seriesRepository,
    );
    const fileSystem = new NodeFileSystem();
    const probe = new CachedFileProbe(fileSystem, config.clock);
    const reader = new LinkReader(probe, config.urlSchemes, config.home);
    const stats = new SqliteStatsRepository(database);
    const statsConnections = new SqliteStatsConnectionRepository(database);
    const families = new SingleFamilies(releases, songs);
    const releaseLinks = new SqliteReleaseLinks(linkPaths);
    const presenter = new FileLinkPresenter(roots, new SongFinalMasters(songs), reader);
    const targets = new RepositoryLinkTargets(songs, releases, plans, shoots);
    const writer = new LinkWriter(links, roots, targets, fileSystem, probe, reader, transaction, today);
    const walker = new FolderWalker(fileSystem);
    const sharing = new SqliteTaskSharingRepository(database);
    const taskScheduler = new TaskSharingScheduler(() => sharing.find()?.isEnabled() === true);
    const changes = (now: Instant): void => {
        backupScheduler.noteChange(now);
        taskScheduler.noteChange(now);
    };
    return {
        config,
        database,
        transaction,
        queue,
        statsConnections,
        preferences,
        today,
        backupScheduler,
        backupStore,
        songs,
        releases,
        plans,
        linkPaths,
        links,
        roots,
        posts,
        promotions,
        contributors,
        credits,
        clips,
        shoots,
        seriesRepository,
        catalog,
        fileSystem,
        probe,
        reader,
        stats,
        families,
        releaseLinks,
        presenter,
        targets,
        writer,
        walker,
        sharing,
        taskScheduler,
        changes,
    };
}

export type Adapters = ReturnType<typeof adapters>;
