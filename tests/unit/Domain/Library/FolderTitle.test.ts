import { describe, expect, it } from 'vitest';
import { FolderTitle } from '../../../../src/main/Domain/Library/FolderTitle';

describe('FolderTitle (I5)', () => {
    it.each([
        ['01 - Break Me', 'Break Me'],
        ['1. Break Me', 'Break Me'],
        ['07_Dark Anger', 'Dark Anger'],
        ['  Dark    Anger  ', 'Dark Anger'],
        ['01 - Album  - I’m not okay', 'Album - I’m not okay'],
        ['1999 Dreams', '1999 Dreams'],
        ['42', '42'],
        ['01 - ', '01 -'],
    ])('titles %s as %s', (name, title) => {
        expect(FolderTitle.of(name)).toBe(title);
    });

    it('keeps at most 120 characters', () => {
        expect(FolderTitle.of('x'.repeat(200))).toHaveLength(120);
    });

    it('compares titles ignoring case, accents and punctuation', () => {
        expect(FolderTitle.key('She needs help')).toBe(FolderTitle.key('She Needs Help!'));
        expect(FolderTitle.key('Don’t know how')).toBe(FolderTitle.key("Don't Know How"));
        expect(FolderTitle.key('Mémoire')).toBe(FolderTitle.key('memoire'));
        expect(FolderTitle.key('Break Me')).not.toBe(FolderTitle.key('Break Me Again'));
    });

    it('matches whole words at the start of a name', () => {
        const words = FolderTitle.words('Break me_Master02');
        expect(words).toEqual(['break', 'me', 'master02']);
        expect(FolderTitle.startsWith(words, FolderTitle.words('Break Me'))).toBe(true);
        expect(FolderTitle.startsWith(FolderTitle.words('Darkest Memories'), FolderTitle.words('Dark'))).toBe(false);
        expect(FolderTitle.startsWith(words, [])).toBe(false);
    });
});
