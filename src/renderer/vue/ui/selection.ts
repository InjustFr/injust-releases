export interface Selection {
    readonly keys: ReadonlySet<string>;
    readonly anchor: string | null;
}

export const NO_SELECTION: Selection = { keys: new Set(), anchor: null };

export function selectKey(selection: Selection, order: readonly string[], key: string, on: boolean, range: boolean): Selection {
    const keys = new Set(selection.keys);
    const from = selection.anchor === null ? -1 : order.indexOf(selection.anchor);
    const to = order.indexOf(key);
    if (range && from >= 0 && to >= 0) {
        for (const each of order.slice(Math.min(from, to), Math.max(from, to) + 1)) {
            if (on) {
                keys.add(each);
            } else {
                keys.delete(each);
            }
        }
        return { keys, anchor: selection.anchor };
    }
    if (on) {
        keys.add(key);
    } else {
        keys.delete(key);
    }
    return { keys, anchor: key };
}

export const selectAll = (order: readonly string[]): Selection => ({ keys: new Set(order), anchor: null });

export const selectedIn = (selection: Selection, order: readonly string[]): string[] => order.filter((key) => selection.keys.has(key));
