import type { WebContents } from 'electron';

export const NavigationGuard = {
    install(contents: WebContents, origins: readonly string[], openUrl: (url: string) => void): void {
        const allowed = (url: string): boolean => origins.some((origin) => url.startsWith(origin));
        contents.on('will-navigate', (event) => {
            if (!allowed(event.url)) {
                event.preventDefault();
            }
        });
        contents.on('will-redirect', (event) => {
            if (!allowed(event.url)) {
                event.preventDefault();
            }
        });
        contents.on('will-attach-webview', (event) => {
            event.preventDefault();
        });
        contents.setWindowOpenHandler(({ url }) => {
            if (url.startsWith('https:')) {
                openUrl(url);
            }
            return { action: 'deny' };
        });
    },
};
