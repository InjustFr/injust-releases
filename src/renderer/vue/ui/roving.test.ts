import { describe, expect, it } from 'vitest';
import { rovingTarget } from './roving';

describe('roving focus', () => {
    it('moves between rows with the arrows of its orientation and stops at the ends', () => {
        expect(rovingTarget('ArrowDown', 0, 3, 'vertical')).toBe(1);
        expect(rovingTarget('ArrowDown', 2, 3, 'vertical')).toBe(2);
        expect(rovingTarget('ArrowUp', 0, 3, 'vertical')).toBe(0);
        expect(rovingTarget('ArrowRight', 1, 3, 'horizontal')).toBe(2);
        expect(rovingTarget('ArrowLeft', 1, 3, 'horizontal')).toBe(0);
        expect(rovingTarget('ArrowDown', 1, 3, 'horizontal')).toBeNull();
        expect(rovingTarget('Home', 2, 3, 'vertical')).toBe(0);
        expect(rovingTarget('End', 0, 3, 'horizontal')).toBe(2);
        expect(rovingTarget('ArrowDown', 0, 0, 'vertical')).toBeNull();
    });
});
