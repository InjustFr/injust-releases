import type { AgendaItemView } from '../../../../contract/views';
import { itemKey } from './rows';

export interface TickedItem<T extends AgendaItemView = AgendaItemView> {
    item: T;
    after: string | null;
}

export function tickedEntry<T extends AgendaItemView>(list: readonly T[], item: T): TickedItem<T> {
    const index = list.findIndex((candidate) => itemKey(candidate) === itemKey(item));
    const before = index > 0 ? list[index - 1] : undefined;
    return { item, after: before === undefined ? null : itemKey(before) };
}

export function withTicked<T extends AgendaItemView>(current: readonly T[], ticked: readonly TickedItem<T>[]): T[] {
    const merged = [...current];
    for (const entry of ticked) {
        const key = itemKey(entry.item);
        if (merged.some((item) => itemKey(item) === key)) {
            continue;
        }
        const anchor = entry.after === null ? -1 : merged.findIndex((item) => itemKey(item) === entry.after);
        const at = anchor === -1 && entry.after !== null ? merged.length : anchor + 1;
        merged.splice(at, 0, entry.item);
    }
    return merged;
}
