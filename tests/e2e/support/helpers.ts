import type { ElectronApplication, Locator, Page } from '@playwright/test';
import type { ChannelName, RequestOf, ResponseOf } from '../../../src/contract/channels';

export async function call<C extends ChannelName>(page: Page, channel: C, request: RequestOf<C>): Promise<ResponseOf<C>> {
    return page.evaluate(
        async ([name, payload]) => {
            const envelope = await window.injust.invoke(name, payload);
            if (!envelope.ok) {
                throw new Error(`${name}: ${envelope.error.type}`);
            }
            return envelope.data;
        },
        [channel, request] as const,
    );
}

export async function chooseAppearance(page: Page, appearance: 'light' | 'dark'): Promise<void> {
    await call(page, 'choose-appearance', { appearance });
    await page.waitForFunction((wanted) => window.matchMedia(`(prefers-color-scheme: ${wanted})`).matches, appearance);
}

export async function answerDialogs(app: ElectronApplication, paths: string[]): Promise<void> {
    await app.evaluate(({ dialog }, chosen) => {
        dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: chosen });
        dialog.showSaveDialog = () => Promise.resolve({ canceled: false, filePath: chosen[0] ?? '' });
    }, paths);
}

export async function windowRefocused(app: ElectronApplication): Promise<void> {
    await app.evaluate(({ app: electronApp, BrowserWindow }) => {
        electronApp.emit('browser-window-focus', {}, BrowserWindow.getAllWindows()[0]);
    });
}

export async function clickMenuItem(app: ElectronApplication, accelerator: string): Promise<void> {
    await app.evaluate(({ Menu }, wanted) => {
        const find = (items: Electron.MenuItem[]): Electron.MenuItem | undefined => {
            for (const item of items) {
                if (item.accelerator === wanted) {
                    return item;
                }
                const submenu = item.submenu as Electron.Menu | null | undefined;
                const inner = submenu ? find(submenu.items) : undefined;
                if (inner !== undefined) {
                    return inner;
                }
            }
            return undefined;
        };
        const item = find(Menu.getApplicationMenu()?.items ?? []);
        if (!item?.enabled) {
            throw new Error(`No enabled menu item for ${wanted}`);
        }
        item.click.call(item);
    }, accelerator);
}

export const toast = (page: Page, text: string): Locator => page.getByTestId('toast').filter({ hasText: text });

export async function chooseFromNativeMenu(app: ElectronApplication, label: string): Promise<void> {
    await app.evaluate(({ Menu }, wanted) => {
        const original = Menu.buildFromTemplate.bind(Menu);
        Menu.buildFromTemplate = (template) => {
            const menu = original(template);
            const item = template.find((candidate) => candidate.label === wanted);
            menu.popup = (options) => {
                const click = item?.click as (() => void) | undefined;
                click?.();
                options?.callback?.();
            };
            return menu;
        };
    }, label);
}
