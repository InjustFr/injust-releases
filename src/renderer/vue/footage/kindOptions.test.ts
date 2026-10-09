import { describe, expect, it } from 'vitest';
import { clipKindOptions } from './kindOptions';

describe('kinds offered for a clip', () => {
    it('starts with Not sorted, then every kind grouped like the post editor', () => {
        const options = clipKindOptions(
            (kind) => kind,
            (group) => group,
            'Not sorted',
        );
        expect(options[0]).toEqual({ value: null, label: 'Not sorted' });
        expect(options).toHaveLength(24);
        expect(options.find((option) => option.value === 'milestone')?.group).toBe('byHand');
        expect(options.find((option) => option.value === 'guitar_playthrough')?.group).toBe('other');
    });
});
