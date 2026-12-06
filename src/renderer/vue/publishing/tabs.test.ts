import { describe, expect, it } from 'vitest';
import { publishingTabAt, publishingTabOf } from './tabs';

describe('Publishing tabs', () => {
    it('reads the tab from the query, Plan by default', () => {
        expect(publishingTabOf('stats')).toBe('stats');
        expect(publishingTabOf('footage')).toBe('footage');
        expect(publishingTabOf('plan')).toBe('plan');
        expect(publishingTabOf('series')).toBe('series');
        expect(publishingTabOf(undefined)).toBe('plan');
        expect(publishingTabOf('nope')).toBe('plan');
        expect(publishingTabOf(['stats'])).toBe('plan');
    });

    it('maps ⌘⌥1 to ⌘⌥4 to the tabs in order', () => {
        expect(publishingTabAt('Digit1')).toBe('plan');
        expect(publishingTabAt('Digit2')).toBe('footage');
        expect(publishingTabAt('Digit3')).toBe('stats');
        expect(publishingTabAt('Digit4')).toBe('series');
        expect(publishingTabAt('Digit9')).toBeNull();
        expect(publishingTabAt('KeyA')).toBeNull();
    });
});
