import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES, languageName, languageOptions } from './languages';

describe('song languages (U3)', () => {
    it('names a language in the app’s language, capitalised', () => {
        expect(languageName('fr', 'en')).toBe('French');
        expect(languageName('en', 'fr')).toBe('Anglais');
        expect(languageName('fr', 'fr')).toBe('Français');
    });

    it('offers every ISO 639-1 code once, sorted by name, with the code as a hint', () => {
        const options = languageOptions('en');
        expect(options).toHaveLength(LANGUAGE_CODES.length);
        expect(new Set(options.map((option) => option.value)).size).toBe(LANGUAGE_CODES.length);
        expect(options.find((option) => option.value === 'fr')).toEqual({ value: 'fr', label: 'French', hint: 'fr' });
        expect(options[0]?.label.localeCompare(options[1]?.label ?? '')).toBeLessThanOrEqual(0);
    });
});
