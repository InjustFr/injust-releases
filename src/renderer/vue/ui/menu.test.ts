import { describe, expect, it } from 'vitest';
import { chosenAction, contextMenuRequest, SEPARATOR, tidy, type MenuEntry } from './menu';

const noop = (): void => undefined;

describe('row menus', () => {
    const open = { id: 'open', label: 'Open', run: noop } as const;
    const remove = { id: 'delete-release', label: 'Delete release…', run: noop, danger: true } as const;
    const disabled = { id: 'show-folder', label: 'Show folder in Finder', run: noop, enabled: false } as const;

    it('drops leading, doubled and trailing separators', () => {
        const entries: MenuEntry[] = [SEPARATOR, open, SEPARATOR, SEPARATOR, remove, SEPARATOR];
        expect(tidy(entries)).toEqual([open, SEPARATOR, remove]);
    });

    it('sends the same items to the native menu', () => {
        expect(contextMenuRequest([open, disabled, SEPARATOR, remove])).toEqual([
            { id: 'open', label: 'Open', enabled: true, separator: false },
            { id: 'show-folder', label: 'Show folder in Finder', enabled: false, separator: false },
            { id: 'separator', label: '', enabled: true, separator: true },
            { id: 'delete-release', label: 'Delete release…', enabled: true, separator: false },
        ]);
    });

    it('runs only an enabled item that was offered', () => {
        const entries: MenuEntry[] = [open, disabled, SEPARATOR, remove];
        expect(chosenAction(entries, 'delete-release')).toBe(remove);
        expect(chosenAction(entries, 'show-folder')).toBeNull();
        expect(chosenAction(entries, 'separator')).toBeNull();
        expect(chosenAction(entries, 'unlink')).toBeNull();
        expect(chosenAction(entries, null)).toBeNull();
    });
});
