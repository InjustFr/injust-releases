export function moved<T>(items: readonly T[], from: number, delta: -1 | 1): T[] | null {
    const to = from + delta;
    if (from < 0 || from >= items.length || to < 0 || to >= items.length) {
        return null;
    }
    const next = [...items];
    const [item] = next.splice(from, 1);
    if (item === undefined) {
        return null;
    }
    next.splice(to, 0, item);
    return next;
}

export function restored<T>(previous: readonly T[], current: readonly T[]): T[] {
    const present = new Set(current);
    return [...previous.filter((item) => present.has(item)), ...current.filter((item) => !previous.includes(item))];
}
