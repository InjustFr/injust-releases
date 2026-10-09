import { itemKey, type DeadlineItem } from './rows';

export interface TickedItem {
    item: DeadlineItem;
    after: string | null;
}

export function tickedEntry(list: readonly DeadlineItem[], item: DeadlineItem): TickedItem {
    const index = list.findIndex((candidate) => itemKey(candidate) === itemKey(item));
    const before = index > 0 ? list[index - 1] : undefined;
    return { item, after: before === undefined ? null : itemKey(before) };
}

export function withTicked(current: readonly DeadlineItem[], ticked: readonly TickedItem[]): DeadlineItem[] {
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
