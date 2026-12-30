import { BrowserWindow, screen } from 'electron';
import type { WindowStateStore } from '../../Application/WindowStateStore';
import { NavigationGuard } from './NavigationGuard';
import { WINDOW_SIZE, WindowBounds } from './WindowBounds';

export interface MainWindowOptions {
    preload: string;
    url: string;
    background: string;
    e2e: boolean;
    hidden: boolean;
    devTools: boolean;
    store: WindowStateStore;
    origins: readonly string[];
    openUrl: (url: string) => void;
}

export const MainWindow = {
    create(options: MainWindowOptions): BrowserWindow {
        const saved = options.e2e
            ? null
            : WindowBounds.fit(
                  options.store.load(),
                  screen.getAllDisplays().map((display) => display.workArea),
              );
        const window = new BrowserWindow({
            width: saved?.width ?? WINDOW_SIZE.width,
            height: saved?.height ?? WINDOW_SIZE.height,
            ...(saved === null ? {} : { x: saved.x, y: saved.y }),
            minWidth: WINDOW_SIZE.minWidth,
            minHeight: WINDOW_SIZE.minHeight,
            show: false,
            backgroundColor: options.background,
            titleBarStyle: 'hiddenInset',
            trafficLightPosition: { x: 20, y: 18 },
            ...(options.e2e ? { enableLargerThanScreen: true } : {}),
            ...(options.hidden ? { opacity: 0, hasShadow: false, hiddenInMissionControl: true } : {}),
            webPreferences: {
                preload: options.preload,
                sandbox: true,
                contextIsolation: true,
                nodeIntegration: false,
                nodeIntegrationInWorker: false,
                webSecurity: true,
                allowRunningInsecureContent: false,
                experimentalFeatures: false,
                disableBlinkFeatures: 'FileSystemAccessLocal',
                navigateOnDragDrop: false,
                spellcheck: true,
                devTools: options.devTools,
                backgroundThrottling: !options.hidden,
            },
        });
        NavigationGuard.install(window.webContents, options.origins, options.openUrl);
        window.once('ready-to-show', () => {
            if (options.hidden) {
                window.setIgnoreMouseEvents(true);
                window.showInactive();
            } else if (options.e2e) {
                window.showInactive();
            } else {
                window.show();
            }
        });
        window.on('close', () => {
            if (!options.e2e) {
                options.store.save(window.getNormalBounds());
            }
        });
        void window.loadURL(options.url);
        return window;
    },
};
