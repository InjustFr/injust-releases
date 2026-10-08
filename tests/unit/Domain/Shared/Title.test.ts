import { describe, expect, it } from 'vitest';
import { OptionalText } from '../../../../src/main/Domain/Shared/OptionalText';
import { Title } from '../../../../src/main/Domain/Shared/Title';

describe('Title', () => {
    it('trims and collapses spaces', () => {
        expect(Title.normalize('  Life’s   So\tFucked\n Up  ', 120)).toBe('Life’s So Fucked Up');
    });

    it('composes to NFC', () => {
        expect(Title.normalize('Mémoire', 120)).toBe('Mémoire');
    });

    it('truncates to the maximum number of code points', () => {
        expect(Title.normalize('abcdef', 3)).toBe('abc');
        expect(Title.normalize('🎸🎸🎸🎸', 2)).toBe('🎸🎸');
        expect(Title.normalize('ab cd', 3)).toBe('ab');
    });

    it('returns an empty string for blank input', () => {
        expect(Title.normalize(' \t\n ', 120)).toBe('');
    });
});

describe('OptionalText', () => {
    it('turns blank text into null', () => {
        expect(OptionalText.of('   ', 10)).toBeNull();
        expect(OptionalText.of(null, 10)).toBeNull();
    });

    it('trims and truncates', () => {
        expect(OptionalText.of('  notes  ', 10)).toBe('notes');
        expect(OptionalText.of('abcdefgh', 4)).toBe('abcd');
    });
});
