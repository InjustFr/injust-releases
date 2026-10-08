import type { AgendaItemView } from '../../../contract/views';
import { itemKey } from './rows';

export interface TickedItem {
    item: AgendaItemView;
    after: string | null;
}

export function tickedEntry(list: readonly AgendaItemView[], item: AgendaItemView): TickedItem {
    const index = list.findIndex((candidate) => itemKey(candidate) === itemKey(item));
    const before = index > 0 ? list[index - 1] : undefined;
    return { item, after: before === undefined ? null : itemKey(before) };
}

export function withTicked(current: readonly AgendaItemView[], ticked: readonly TickedItem[]): AgendaItemView[] {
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
