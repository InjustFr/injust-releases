import type { FootageStockView, PostKind } from '../../../../contract/views';

export interface ReadyCount {
    kind: PostKind;
    n: number;
}

export function readyCounts(stock: Pick<FootageStockView, 'kinds'> | undefined): ReadyCount[] {
    return (stock?.kinds ?? []).filter((entry) => entry.ready > 0).map((entry) => ({ kind: entry.kind, n: entry.ready }));
}

export interface KindNames {
    name(kind: PostKind): string;
    plural(kind: PostKind): string;
}

export function kindPhrase(n: number, kind: PostKind, names: KindNames): string {
    return n === 1 ? names.name(kind) : names.plural(kind);
}
