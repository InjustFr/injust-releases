import { describe, expect, it } from 'vitest';
import { moved } from './reorder';

describe('reorder', () => {
    it('moves an item one place up or down', () => {
        expect(moved(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
        expect(moved(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    });

    it('does nothing past either end', () => {
        expect(moved(['a', 'b'], 0, -1)).toBeNull();
        expect(moved(['a', 'b'], 1, 1)).toBeNull();
        expect(moved([], 0, 1)).toBeNull();
    });
});
