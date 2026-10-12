import type { WebContents } from 'electron';

const originOf = (url: string): string | null => {
    try {
        const parsed = new URL(url);
        return parsed.host === '' ? null : `${parsed.protocol}//${parsed.host}`;
    } catch {
        return null;
    }
};

export const NavigationGuard = {
    allows(url: string, origins: readonly string[]): boolean {
        const origin = originOf(url);
        return origin !== null && origins.some((allowed) => originOf(allowed) === origin);
    },

    grants(permission: string, url: string | null, origins: readonly string[]): boolean {
        return permission === 'clipboard-sanitized-write' && url !== null && NavigationGuard.allows(url, origins);
    },

    opensOutside(url: string): boolean {
        return originOf(url)?.startsWith('https://') === true;
    },

    install(contents: WebContents, origins: readonly string[], openUrl: (url: string) => void): void {
        contents.on('will-navigate', (event) => {
            if (!NavigationGuard.allows(event.url, origins)) {
                event.preventDefault();
            }
        });
        contents.on('will-redirect', (event) => {
            if (!NavigationGuard.allows(event.url, origins)) {
                event.preventDefault();
            }
        });
        contents.on('will-attach-webview', (event) => {
            event.preventDefault();
        });
        contents.setWindowOpenHandler(({ url }) => {
            if (NavigationGuard.opensOutside(url)) {
                openUrl(url);
            }
            return { action: 'deny' };
        });
    },
};
