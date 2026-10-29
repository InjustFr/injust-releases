import { describe, expect, it } from 'vitest';
import { NO_SELECTION, selectAll, selectedIn, selectKey } from './selection';

const ORDER = ['a', 'b', 'c', 'd', 'e'];

describe('selection', () => {
    it('ticks one row and remembers it as the anchor', () => {
        const one = selectKey(NO_SELECTION, ORDER, 'b', true, false);
        expect([[...one.keys], one.anchor]).toEqual([['b'], 'b']);
        expect([...selectKey(one, ORDER, 'b', false, false).keys]).toEqual([]);
    });

    it('a shift-click sets every row from the anchor to the clicked one, either way, and keeps the anchor', () => {
        const one = selectKey(NO_SELECTION, ORDER, 'd', true, false);
        const range = selectKey(one, ORDER, 'b', true, true);
        expect([selectedIn(range, ORDER), range.anchor]).toEqual([['b', 'c', 'd'], 'd']);
        expect(selectedIn(selectKey(range, ORDER, 'c', false, true), ORDER)).toEqual(['b']);
    });

    it('a shift-click without an anchor in the list ticks that row alone', () => {
        expect(selectedIn(selectKey({ keys: new Set(), anchor: 'gone' }, ORDER, 'c', true, true), ORDER)).toEqual(['c']);
    });

    it('selects all and keeps only the rows still listed', () => {
        expect(selectedIn(selectAll(['a', 'z']), ORDER)).toEqual(['a']);
    });
});
