import { describe, expect, it } from 'vitest';
import { queryKey, stableStringify } from './queryKey';

describe('queryKey', () => {
    it('ignores property order', () => {
        expect(queryKey('show-release', { id: 'A', tab: 'plan' })).toBe(queryKey('show-release', { tab: 'plan', id: 'A' }));
    });

    it('sorts nested objects but keeps array order', () => {
        expect(stableStringify({ b: [2, 1], a: { d: null, c: 'x' } })).toBe('{"a":{"c":"x","d":null},"b":[2,1]}');
    });

    it('drops undefined properties', () => {
        expect(stableStringify({ a: undefined, b: 1 })).toBe('{"b":1}');
    });

    it('keys by channel', () => {
        expect(queryKey('show-session', {})).toBe('show-session {}');
        expect(queryKey('show-settings', {})).not.toBe(queryKey('show-session', {}));
    });
});
