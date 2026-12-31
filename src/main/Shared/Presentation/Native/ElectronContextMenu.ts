import { Menu, type BrowserWindow, type MenuItemConstructorOptions } from 'electron';
import type { RowMenuId } from '../../../../contract/channels';
import type { ContextMenu, ContextMenuItem } from './ContextMenu';

export const CLICK_AFTER_CLOSE_MS = 150;

export class ElectronContextMenu implements ContextMenu {
    constructor(private readonly window: () => BrowserWindow | null) {}

    popup(items: readonly ContextMenuItem[]): Promise<RowMenuId | null> {
        const owner = this.window();
        if (owner === null || items.every((item) => item.separator)) {
            return Promise.resolve(null);
        }
        return new Promise((resolve) => {
            let settled = false;
            const settle = (chosen: RowMenuId | null): void => {
                if (!settled) {
                    settled = true;
                    resolve(chosen);
                }
            };
            const template = items.map((item): MenuItemConstructorOptions =>
                item.separator
                    ? { type: 'separator' }
                    : {
                          label: item.label,
                          enabled: item.enabled,
                          click: () => {
                              settle(item.id);
                          },
                      },
            );
            Menu.buildFromTemplate(template).popup({
                window: owner,
                callback: () => {
                    setTimeout(() => {
                        settle(null);
                    }, CLICK_AFTER_CLOSE_MS);
                },
            });
        });
    }
}
