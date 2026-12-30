import type { Platform } from '../../../../contract/views';

export type CheckItem =
    | { key: 'publishing.check.e2'; first: Platform; others: Platform[] }
    | { key: 'publishing.check.e2One'; first: Platform }
    | { key: `publishing.check.e${1 | 3 | 4 | 5 | 6 | 7 | 8 | 9}` };

export function checklist(platforms: readonly Platform[]): CheckItem[] {
    const [first = 'instagram', ...others] = platforms;
    const e2: CheckItem = others.length === 0 ? { key: 'publishing.check.e2One', first } : { key: 'publishing.check.e2', first, others };
    return [
        { key: 'publishing.check.e1' },
        e2,
        { key: 'publishing.check.e3' },
        { key: 'publishing.check.e4' },
        { key: 'publishing.check.e5' },
        { key: 'publishing.check.e6' },
        { key: 'publishing.check.e7' },
        { key: 'publishing.check.e8' },
        { key: 'publishing.check.e9' },
    ];
}
