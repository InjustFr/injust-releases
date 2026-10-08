import { describe, expect, it } from 'vitest';
import { moved, restored } from './reorder';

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

    it('puts a list back in its previous order, keeping only what is still there and appending the rest', () => {
        expect(restored(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['a', 'b', 'c']);
        expect(restored(['a', 'b', 'c'], ['c', 'a'])).toEqual(['a', 'c']);
        expect(restored(['a', 'b'], ['b', 'x', 'a'])).toEqual(['a', 'b', 'x']);
    });
});
