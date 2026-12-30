import type { PostKind } from '../../../../contract/views';
import { kindGroups } from '../publishing/kinds';

export interface KindOption {
    value: PostKind | null;
    label: string;
    group?: string;
}

export function clipKindOptions(name: (kind: PostKind) => string, group: (key: string) => string, none: string): KindOption[] {
    return [
        { value: null, label: none },
        ...kindGroups(null).flatMap((entry) => entry.kinds.map((kind) => ({ value: kind, label: name(kind), group: group(entry.key) }))),
    ];
}
