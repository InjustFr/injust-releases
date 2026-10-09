export const SHARE_TOTAL_BP = 10000;

const SHARE = /^(\d{1,3})(?:[.,](\d{1,2}))?$/;

export function parseShare(text: string): number | null | 'invalid' {
    const value = text.replace(/[\s\u00a0%]/g, '');
    if (value === '') {
        return null;
    }
    const match = SHARE.exec(value);
    if (match === null) {
        return 'invalid';
    }
    const bp = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
    return bp >= 1 && bp <= SHARE_TOTAL_BP ? bp : 'invalid';
}

export const formatShare = (bp: number): string => (bp / 100).toFixed(2);

export interface ShareTotal {
    bp: number;
    complete: boolean;
    any: boolean;
}

export function shareTotal(texts: readonly string[]): ShareTotal {
    const parsed = texts.map(parseShare);
    const numbers = parsed.filter((value): value is number => typeof value === 'number');
    const bp = numbers.reduce((sum, value) => sum + value, 0);
    return { bp, complete: numbers.length === texts.length && bp === SHARE_TOTAL_BP, any: numbers.length > 0 };
}

export function sharesFor(texts: readonly string[], set: boolean): (number | null)[] | 'invalid' {
    if (!set) {
        return texts.map(() => null);
    }
    if (texts.length === 1 && (texts[0] ?? '').trim() === '') {
        return [SHARE_TOTAL_BP];
    }
    const parsed = texts.map(parseShare);
    return parsed.some((value) => value === 'invalid') ? 'invalid' : (parsed as (number | null)[]);
}
