import { _electron as electron, expect, test as base, type ElectronApplication, type Page } from '@playwright/test';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { watchFocus } from './focus';

export const PROJECT_ROOT = resolve(import.meta.dirname, '../../..');
export const E2E_NOW = '2026-10-08T09:00:00+02:00';

export interface Sandbox {
    root: string;
    home: string;
    userData: string;
    dispose(): void;
}

export function createSandbox(): Sandbox {
    const root = realpathSync.native(mkdtempSync(join(tmpdir(), 'injust-e2e-')));
    const home = join(root, 'home');
    const userData = join(root, 'userData');
    mkdirSync(home, { recursive: true });
    mkdirSync(userData, { recursive: true });
    return {
        root,
        home,
        userData,
        dispose: () => {
            rmSync(root, { recursive: true, force: true });
        },
    };
}

export async function launch(
    sandbox: Sandbox,
    options: { now?: string; instagramUrl?: string; googleUrl?: string; tiktokUrl?: string } = {},
): Promise<ElectronApplication> {
    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(process.env)) {
        if (value !== undefined && key !== 'ELECTRON_RUN_AS_NODE' && key !== 'ELECTRON_RENDERER_URL') {
            env[key] = value;
        }
    }
    const app = await electron.launch({
        args: [
            '--disable-audio-output',
            '--use-mock-keychain',
            ...(process.platform === 'linux' ? ['--disable-frame-rate-limit'] : []),
            PROJECT_ROOT,
        ],
        cwd: PROJECT_ROOT,
        colorScheme: null,
        env: {
            ...env,
            HOME: sandbox.home,
            INJUST_E2E: '1',
            INJUST_USER_DATA_DIR: sandbox.userData,
            INJUST_NOW: options.now ?? E2E_NOW,
            INJUST_SYSTEM_LANGUAGES: 'en-GB',
            INJUST_SP_BRIDGE_DIR: join(sandbox.root, 'sp-bridge'),
            INJUST_INSTAGRAM_URL: options.instagramUrl ?? 'http://127.0.0.1:9',
            INJUST_GOOGLE_URL: options.googleUrl ?? 'http://127.0.0.1:9',
            INJUST_TIKTOK_URL: options.tiktokUrl ?? 'http://127.0.0.1:9',
            TZ: 'Europe/Paris',
            LANG: 'en_GB.UTF-8',
        },
    });
    const focus = await watchFocus(app.context());
    await app.evaluate(({ shell }) => {
        const opened: string[] = [];
        Object.assign(globalThis, { openedUrls: opened });
        shell.openExternal = (url) => {
            opened.push(url);
            return Promise.resolve();
        };
    });
    const close = app.close.bind(app);
    app.close = async () => {
        const lost = await focus.take();
        await close();
        expect.soft(lost, 'keyboard focus fell back on the page').toEqual([]);
    };
    return app;
}

export async function mainWindow(app: ElectronApplication, options: { onboard?: boolean } = {}): Promise<Page> {
    const page = await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    if (options.onboard ?? true) {
        const onboarded = await page.evaluate(async () => {
            const session = await window.injust.invoke('show-session', {});
            return session.ok && session.data.onboarded;
        });
        if (!onboarded) {
            await page.evaluate(async () => {
                await window.injust.invoke('complete-onboarding', {});
                window.location.hash = '#/next';
            });
            await page.reload();
            await page.waitForLoadState('domcontentloaded');
        }
    }
    return page;
}

export const test = base.extend<{ sandbox: Sandbox; app: ElectronApplication; page: Page }>({
    sandbox: async ({}, use) => {
        const sandbox = createSandbox();
        await use(sandbox);
        sandbox.dispose();
    },
    app: async ({ sandbox }, use) => {
        const app = await launch(sandbox);
        await use(app);
        await app.close();
    },
    page: async ({ app }, use) => {
        await use(await mainWindow(app));
    },
});

export { expect };
