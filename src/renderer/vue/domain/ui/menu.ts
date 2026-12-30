import type { ContextMenuItemRequest, RowMenuId } from '../../../../contract/channels';

export interface MenuAction {
    id: RowMenuId;
    label: string;
    run: () => void;
    enabled?: boolean;
    danger?: boolean;
    keys?: string;
}

export type MenuEntry = MenuAction | { separator: true };

export const SEPARATOR: MenuEntry = { separator: true };

export const isAction = (entry: MenuEntry): entry is MenuAction => !('separator' in entry);

export function tidy(entries: readonly MenuEntry[]): MenuEntry[] {
    const kept: MenuEntry[] = [];
    for (const entry of entries) {
        const previous = kept.at(-1);
        if (!isAction(entry) && (previous === undefined || !isAction(previous))) {
            continue;
        }
        kept.push(entry);
    }
    while (kept.length > 0 && !isAction(kept[kept.length - 1] ?? SEPARATOR)) {
        kept.pop();
    }
    return kept;
}

export function contextMenuRequest(entries: readonly MenuEntry[]): ContextMenuItemRequest[] {
    return tidy(entries).map((entry) =>
        isAction(entry)
            ? { id: entry.id, label: entry.label, enabled: entry.enabled ?? true, separator: false }
            : { id: 'separator', label: '', enabled: true, separator: true },
    );
}

export function chosenAction(entries: readonly MenuEntry[], chosen: RowMenuId | null): MenuAction | null {
    if (chosen === null || chosen === 'separator') {
        return null;
    }
    return entries.filter(isAction).find((entry) => entry.id === chosen && (entry.enabled ?? true)) ?? null;
}
