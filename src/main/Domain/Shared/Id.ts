import { isValid, monotonicFactory } from 'ulid';

export type Id<T extends string> = string & { readonly __id: T };

export const ULID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{26}$/;

const next = monotonicFactory();

export function newId<T extends string>(): Id<T> {
    return next() as Id<T>;
}

export function isId(raw: string): boolean {
    return ULID_PATTERN.test(raw) && isValid(raw);
}

export function idOf<T extends string>(raw: string): Id<T> {
    if (!isId(raw)) {
        throw new RangeError(`Not an id: ${raw}`);
    }
    return raw as Id<T>;
}
