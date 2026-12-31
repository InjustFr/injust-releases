import { app, ipcMain, protocol, session, type BrowserWindow } from 'electron';
import { init as initErrorReporting, IPCMode } from '@sentry/electron/main';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { EVENT_CHANNEL } from '../contract/channels';
import { SP_BRIDGE_FOLDER } from '../contract/taskFeed';
import type { AppEvent } from '../contract/events';
import { EffectiveLanguage } from './Preferences/Application/EffectiveLanguage';
import { Today } from './Shared/Application/Today';
import { PLUGIN_ARCHIVE_FILE } from './Tasks/Infrastructure/System/BundledPluginArchive';
import { FileLogger } from './Shared/Infrastructure/System/FileLogger';
import { JsonDialogFolderStore } from './Shared/Infrastructure/System/JsonDialogFolderStore';
import { OffsetClock } from './Shared/Infrastructure/System/OffsetClock';
import { SystemClock } from './Shared/Infrastructure/System/SystemClock';
import type { TaskShare } from './Tasks/Application/TaskShare';
import { Kernel, type KernelConfig } from './Kernel';
import { SenderGuard } from './Shared/Presentation/Ipc/SenderGuard';
import { ElectronAppearance } from './Shared/Presentation/Native/ElectronAppearance';
import { ElectronAppLifecycle } from './Shared/Presentation/Native/ElectronAppLifecycle';
import { ElectronContextMenu } from './Shared/Presentation/Native/ElectronContextMenu';
import { ElectronDialogs } from './Shared/Presentation/Native/ElectronDialogs';
import { ElectronSecretBox } from './Shared/Presentation/Native/ElectronSecretBox';
import { ElectronShell } from './Shared/Presentation/Native/ElectronShell';
import { AppProtocol } from './Shared/Presentation/Protocol/AppProtocol';
import { MediaProtocol } from './Shared/Presentation/Protocol/MediaProtocol';
import { MEDIA_SCHEME, MediaRequest } from './Shared/Presentation/Protocol/MediaRequest';
import { APP_ENTRY, APP_ORIGIN, APP_SCHEME } from './Shared/Presentation/Protocol/RendererPath';
import { ApplicationMenu } from './Shared/Presentation/Window/ApplicationMenu';
import { MainWindow } from './Shared/Presentation/Window/MainWindow';
import { NavigationGuard } from './Shared/Presentation/Window/NavigationGuard';
import { StartupDialog } from './Shared/Presentation/Window/StartupDialog';
import { errorReportingOptions } from './ErrorReporting';
import { startupFailureOf } from './StartupFailures';

const INSTAGRAM_URL = 'https://graph.instagram.com';
const NOWHERE_URL = 'http://127.0.0.1:9';
const GOOGLE = {
    consent: 'https://accounts.google.com/o/oauth2/v2/auth',
    token: 'https://oauth2.googleapis.com/token',
    data: 'https://www.googleapis.com/youtube/v3',
    analytics: 'https://youtubeanalytics.googleapis.com/v2/reports',
};

const TIKTOK = {
    consent: 'https://www.tiktok.com/v2/auth/authorize/',
    api: 'https://open.tiktokapis.com/v2',
};
const unpackaged = !app.isPackaged;
const e2e = unpackaged && process.env['INJUST_E2E'] === '1';
const tiktokUrl = (unpackaged ? process.env['INJUST_TIKTOK_URL'] : undefined) ?? (e2e ? NOWHERE_URL : null);
const googleUrl = (unpackaged ? process.env['INJUST_GOOGLE_URL'] : undefined) ?? (e2e ? NOWHERE_URL : null);
const env = {
    tiktok: tiktokUrl === null ? TIKTOK : { consent: 'https://tiktok.invalid/auth', api: `${tiktokUrl}/v2` },
    google:
        googleUrl === null
            ? GOOGLE
            : {
                  consent: 'https://google.invalid/auth',
                  token: `${googleUrl}/token`,
                  data: `${googleUrl}/youtube/v3`,
                  analytics: `${googleUrl}/v2/reports`,
              },
    rendererUrl: unpackaged ? (process.env['ELECTRON_RENDERER_URL'] ?? null) : null,
    userDataDir: unpackaged ? (process.env['INJUST_USER_DATA_DIR'] ?? null) : null,
    now: e2e ? (process.env['INJUST_NOW'] ?? null) : null,
    systemLanguages: e2e ? (process.env['INJUST_SYSTEM_LANGUAGES']?.split(',') ?? null) : null,
    spBridgeDir: unpackaged ? (process.env['INJUST_SP_BRIDGE_DIR'] ?? null) : null,
    instagramUrl: (unpackaged ? process.env['INJUST_INSTAGRAM_URL'] : undefined) ?? (e2e ? NOWHERE_URL : INSTAGRAM_URL),
    e2e,
    hidden: e2e && process.env['INJUST_E2E_VISIBLE'] !== '1',
};

const reporting = errorReportingOptions(app.isPackaged, app.getVersion());
if (reporting !== null) {
    initErrorReporting({ ...reporting, ipcMode: IPCMode.Classic });
}

const userDataDir = env.userDataDir ?? join(app.getPath('appData'), unpackaged ? 'Injust Release (dev)' : 'Injust Release');
app.setPath('userData', userDataDir);

const BACKUP_CHECK_MS = 60_000;
const STATS_CHECK_MS = 60_000;
const TASK_SHARING_CHECK_MS = 1000;

let mainWindow: BrowserWindow | null = null;
let kernel: Kernel | null = null;
let quitBackupTried = false;
let quitPublishTried = false;
let taskWork: Promise<void> | null = null;

const currentWindow = (): BrowserWindow | null => (mainWindow !== null && !mainWindow.isDestroyed() ? mainWindow : null);

function send(event: AppEvent): void {
    currentWindow()?.webContents.send(EVENT_CHANNEL, event);
}

if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    app.on('second-instance', () => {
        const window = currentWindow();
        if (window === null) {
            return;
        }
        if (window.isMinimized()) {
            window.restore();
        }
        window.show();
        window.focus();
    });

    if (!(env.e2e && process.platform === 'linux' && process.getuid?.() === 0)) {
        app.enableSandbox();
    }
    if (env.e2e && process.platform === 'darwin') {
        app.setActivationPolicy('accessory');
    }

    protocol.registerSchemesAsPrivileged([
        { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, codeCache: true } },
        { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } },
    ]);

    void app.whenReady().then(boot);

    app.on('browser-window-focus', () => {
        kernel?.probe.clear();
        send({ type: 'focus' });
        if (kernel !== null) {
            readTaskJournal(kernel);
        }
    });

    app.on('before-quit', () => {
        backUpBeforeQuit();
        publishBeforeQuit();
    });

    app.on('will-quit', () => {
        kernel?.close();
        kernel = null;
    });

    app.on('window-all-closed', () => {
        app.quit();
    });
}

function boot(): void {
    const logger = new FileLogger(join(userDataDir, 'logs'));
    const clock = env.now === null ? new SystemClock() : new OffsetClock(env.now);
    const shell = new ElectronShell(currentWindow);
    const appearance = new ElectronAppearance(currentWindow);
    const systemLanguages = (): readonly string[] => env.systemLanguages ?? app.getPreferredSystemLanguages();
    let language = EffectiveLanguage.of(null, systemLanguages());
    const menu = new ApplicationMenu(
        {
            send,
            openDataFolder: () => {
                void shell.open(userDataDir);
            },
            showLogFile: () => {
                shell.reveal(logger.path);
            },
        },
        unpackaged,
    );
    const native = {
        dialogs: new ElectronDialogs(currentWindow, () => language, new JsonDialogFolderStore(join(userDataDir, 'dialog-folders.json'))),
        shell,
        lifecycle: new ElectronAppLifecycle(env.e2e),
        appearance,
        contextMenu: new ElectronContextMenu(currentWindow),
        secrets: new ElectronSecretBox(),
        menu: {
            rebuild: (next: typeof language) => {
                language = next;
                menu.rebuild(next);
            },
            enableLinkFiles: (enabled: boolean) => {
                menu.enableLinkFiles(enabled);
            },
        },
    };
    const licenceFolder = unpackaged ? join(app.getAppPath(), 'node_modules', 'electron', 'dist') : join(process.resourcesPath, 'licenses');

    const config: KernelConfig = {
        userDataDir,
        home: homedir(),
        clock,
        appVersion: app.getVersion(),
        versions: {
            app: app.getVersion(),
            electron: process.versions.electron,
            chrome: process.versions.chrome,
            node: process.versions.node,
            sqlite: process.versions['sqlite'] ?? '',
        },
        systemLanguages,
        urlSchemes: { canOpen: (scheme) => app.getApplicationNameForProtocol(`${scheme}://`) !== '' },
        logger,
        licences: {
            electron: join(licenceFolder, unpackaged ? 'LICENSE' : 'LICENSE.electron.txt'),
            chromium: join(licenceFolder, 'LICENSES.chromium.html'),
        },
        spBridgeDir: env.spBridgeDir ?? join(app.getPath('appData'), SP_BRIDGE_FOLDER),
        instagramUrl: env.instagramUrl,
        google: env.google,
        tiktok: env.tiktok,
        pluginArchive: unpackaged
            ? join(app.getAppPath(), 'out', 'sp-plugin', PLUGIN_ARCHIVE_FILE)
            : join(process.resourcesPath, 'sp-plugin', PLUGIN_ARCHIVE_FILE),
    };

    try {
        kernel = Kernel.boot(config, native);
    } catch (error) {
        logger.error('Boot failed', error);
        const restored = StartupDialog.show(startupFailureOf(error), language, {
            reveal: () => {
                shell.reveal(Kernel.databasePath(userDataDir));
            },
            showLog: () => {
                shell.reveal(logger.path);
            },
            restore: (path) => {
                try {
                    Kernel.requestRestore(config, path);
                    return true;
                } catch (failure) {
                    logger.error('Restore request failed', failure);
                    return false;
                }
            },
        });
        if (restored && !env.e2e) {
            app.relaunch();
        }
        app.exit(restored ? 0 : 1);
        return;
    }

    const initial = kernel.handlers.showSession.handle();
    native.menu.rebuild(initial.language);
    appearance.apply(initial.appearance);

    const origins = env.rendererUrl === null ? [APP_ORIGIN] : [APP_ORIGIN, env.rendererUrl];
    kernel.dispatcher(new SenderGuard(() => currentWindow()?.webContents ?? null, origins)).registerAll(ipcMain, kernel.channels);
    AppProtocol.register(protocol, join(import.meta.dirname, '../renderer'));
    MediaProtocol.register(
        protocol,
        kernel.handlers.openLinkedMedia,
        origins.map((origin) => MediaRequest.originOf(origin)),
    );

    session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
        callback(NavigationGuard.grants(permission, contents.getURL(), origins));
    });
    session.defaultSession.setPermissionCheckHandler((contents, permission) =>
        NavigationGuard.grants(permission, contents?.getURL() ?? null, origins),
    );
    session.defaultSession.on('will-download', (event) => {
        event.preventDefault();
    });

    mainWindow = MainWindow.create({
        preload: join(import.meta.dirname, '../preload/index.cjs'),
        url: env.rendererUrl ?? APP_ENTRY,
        background: appearance.background(),
        e2e: env.e2e,
        hidden: env.hidden,
        devTools: unpackaged,
        store: kernel.windowState,
        origins,
        openUrl: (url) => {
            void shell.openUrl(url);
        },
    });
    mainWindow.on('closed', () => {
        mainWindow = null;
    });
    scheduleBackups(kernel);
    schedulePlanFill(kernel);
    scheduleStatsRefresh(kernel);
    scheduleTaskSharing(kernel);
    logger.info(`Started ${app.getVersion()} with ${userDataDir}`);
}

function scheduleBackups(booted: Kernel): void {
    const timer = setInterval(() => {
        if (kernel !== booted || !booted.backupScheduler.due(booted.config.clock.now())) {
            return;
        }
        void booted.queue
            .enqueue(() => booted.handlers.backUpNow.attempt())
            .then((attempt) => {
                send({ type: 'backup-finished', at: attempt.at.toString(), error: attempt.error });
            });
    }, BACKUP_CHECK_MS);
    timer.unref();
}

function schedulePlanFill(booted: Kernel): void {
    const today = new Today(booted.config.clock);
    let filledOn = today.date();
    const timer = setInterval(() => {
        const day = today.date();
        if (kernel !== booted || day.equals(filledOn)) {
            return;
        }
        filledOn = day;
        void booted.queue.enqueue(() => {
            booted.fillPlan();
        });
    }, BACKUP_CHECK_MS);
    timer.unref();
}

function scheduleStatsRefresh(booted: Kernel): void {
    booted.handlers.refreshStats.listen(() => {
        send({ type: 'stats-changed' });
    });
    const refresh = (): void => {
        if (kernel === booted) {
            void booted.handlers.refreshStats.refreshDue();
        }
    };
    refresh();
    setInterval(refresh, STATS_CHECK_MS).unref();
}

function runTaskWork(booted: Kernel, work: () => Promise<void>): void {
    if (taskWork !== null) {
        return;
    }
    taskWork = Promise.resolve()
        .then(work)
        .catch((error: unknown) => {
            booted.config.logger.error('Task sharing failed', error);
        })
        .finally(() => {
            taskWork = null;
        });
}

function readTaskJournal(booted: Kernel): void {
    runTaskWork(booted, async () => {
        booted.taskScheduler.journalRead(booted.config.clock.now());
        announceApplied(await booted.handlers.taskSync.read());
    });
}

function announceApplied(share: TaskShare | null): void {
    if (share !== null && share.applied + share.refused > 0) {
        send({ type: 'tasks-applied', count: share.applied });
    }
}

function scheduleTaskSharing(booted: Kernel): void {
    const today = new Today(booted.config.clock);
    booted.taskScheduler.dayChanged(today.date());
    booted.taskScheduler.request();
    const timer = setInterval(() => {
        if (kernel !== booted) {
            return;
        }
        const now = booted.config.clock.now();
        booted.taskScheduler.dayChanged(today.date());
        if (booted.taskScheduler.publishDue(now)) {
            runTaskWork(booted, async () => {
                announceApplied(await booted.handlers.taskSync.publish());
            });
        } else if (booted.taskScheduler.journalDue(now)) {
            readTaskJournal(booted);
        }
    }, TASK_SHARING_CHECK_MS);
    timer.unref();
}

function publishBeforeQuit(): void {
    if (quitPublishTried || kernel === null) {
        return;
    }
    quitPublishTried = true;
    if (kernel.taskScheduler.pending()) {
        const logger = kernel.config.logger;
        void kernel.handlers.taskSync.publish().then(
            (share) => {
                if (share !== null && share.error !== null) {
                    logger.error(`Quit task file failed: ${share.error.key}`, null);
                }
            },
            () => undefined,
        );
    }
}

function backUpBeforeQuit(): void {
    if (quitBackupTried || kernel === null) {
        return;
    }
    quitBackupTried = true;
    if (kernel.preferences.get().backup().enabled && kernel.backupScheduler.pending()) {
        const attempt = kernel.handlers.backUpNow.attempt();
        if (attempt.error !== null) {
            kernel.config.logger.error(`Quit backup failed: ${attempt.error}`, null);
        }
    }
}
