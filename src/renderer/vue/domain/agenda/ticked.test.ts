import { describe, expect, it } from 'vitest';
import { stepItem } from '../../testing/fixtures';
import { tickedEntry, withTicked } from './ticked';

describe('ticked items', () => {
    const a = stepItem({ id: 'a' });
    const b = stepItem({ id: 'b' });
    const c = stepItem({ id: 'c' });

    it('puts a ticked item back where it was until the page is left', () => {
        const entry = tickedEntry([a, b, c], b);
        expect(entry).toEqual({ item: b, after: 'step:a' });
        expect(withTicked([a, c], [entry]).map((item) => item.id)).toEqual(['a', 'b', 'c']);
    });

    it('keeps the order of several ticked items, the first one included', () => {
        const first = tickedEntry([a, b, c], a);
        const second = tickedEntry(withTicked([b, c], [first]), b);
        expect(withTicked([c], [first, second]).map((item) => item.id)).toEqual(['a', 'b', 'c']);
    });

    it('does not duplicate an item that is listed again', () => {
        expect(withTicked([a, b], [tickedEntry([a, b], b)]).map((item) => item.id)).toEqual(['a', 'b']);
    });
});
