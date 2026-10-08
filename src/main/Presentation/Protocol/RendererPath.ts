import { normalize, resolve, sep } from 'node:path';

export const APP_SCHEME = 'app';
export const APP_HOST = 'renderer';
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}/`;
export const APP_ENTRY = `${APP_ORIGIN}index.html`;

export const RendererPath = {
    resolve(rendererDir: string, url: string): string | null {
        let parsed: URL;
        try {
            parsed = new URL(url);
        } catch {
            return null;
        }
        if (parsed.protocol !== `${APP_SCHEME}:` || parsed.host !== APP_HOST) {
            return null;
        }
        let relative: string;
        try {
            relative = decodeURIComponent(parsed.pathname);
        } catch {
            return null;
        }
        if (relative.includes('\0')) {
            return null;
        }
        const root = resolve(rendererDir);
        const file = resolve(root, normalize(`.${relative === '/' ? '/index.html' : relative}`));
        return file.startsWith(`${root}${sep}`) ? file : null;
    },
};
