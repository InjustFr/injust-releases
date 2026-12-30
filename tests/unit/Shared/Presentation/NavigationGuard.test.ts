import type { WebContents } from 'electron';
import { describe, expect, it } from 'vitest';
import { NavigationGuard } from '../../../../src/main/Shared/Presentation/Window/NavigationGuard';

type Listener = (event: { url: string; preventDefault: () => void }) => void;

class FakeContents {
    readonly listeners = new Map<string, Listener>();
    openHandler: ((details: { url: string }) => { action: string }) | null = null;

    on(name: string, listener: Listener): this {
        this.listeners.set(name, listener);
        return this;
    }

    setWindowOpenHandler(handler: (details: { url: string }) => { action: string }): void {
        this.openHandler = handler;
    }

    navigate(name: string, url: string): boolean {
        let prevented = false;
        this.listeners.get(name)?.({
            url,
            preventDefault: () => {
                prevented = true;
            },
        });
        return prevented;
    }
}

const PRODUCTION = ['app://renderer'];
const DEVELOPMENT = ['app://renderer', 'http://localhost:5173'];

describe('NavigationGuard (§5.7)', () => {
    it('allows the app origins only, compared as origins and not as prefixes', () => {
        expect(NavigationGuard.allows('app://renderer/index.html#/next', PRODUCTION)).toBe(true);
        expect(NavigationGuard.allows('http://localhost:5173/#/songs', DEVELOPMENT)).toBe(true);
        for (const url of [
            'https://example.com/',
            'http://localhost:5173.evil.test/',
            'http://localhost:5173@evil.test/',
            'app://renderer.evil/index.html',
            'file:///etc/passwd',
            'not a url',
        ]) {
            expect(NavigationGuard.allows(url, DEVELOPMENT), url).toBe(false);
        }
    });

    it('grants only clipboard writes, and only to the app origins', () => {
        expect(NavigationGuard.grants('clipboard-sanitized-write', 'app://renderer/index.html#/releases', PRODUCTION)).toBe(true);
        expect(NavigationGuard.grants('clipboard-sanitized-write', 'https://example.com/', PRODUCTION)).toBe(false);
        expect(NavigationGuard.grants('clipboard-sanitized-write', null, PRODUCTION)).toBe(false);
        for (const permission of ['clipboard-read', 'media', 'notifications', 'geolocation', 'fileSystem']) {
            expect(NavigationGuard.grants(permission, 'app://renderer/index.html', PRODUCTION), permission).toBe(false);
        }
    });

    it('blocks navigation and redirects away from the app, and denies every new window', () => {
        const contents = new FakeContents();
        const opened: string[] = [];
        NavigationGuard.install(contents as unknown as WebContents, PRODUCTION, (url) => opened.push(url));
        expect(contents.navigate('will-navigate', 'https://example.com/')).toBe(true);
        expect(contents.navigate('will-redirect', 'https://example.com/')).toBe(true);
        expect(contents.navigate('will-navigate', 'app://renderer/index.html#/songs')).toBe(false);
        expect(contents.navigate('will-attach-webview', 'app://renderer/index.html')).toBe(true);
        for (const url of ['https://example.com/', 'http://example.com/', 'file:///etc/passwd', 'javascript:alert(1)']) {
            expect(contents.openHandler?.({ url })).toEqual({ action: 'deny' });
        }
        expect(opened).toEqual(['https://example.com/']);
    });
});
