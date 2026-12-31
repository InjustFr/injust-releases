import { describe, expect, it } from 'vitest';
import { EffectiveLanguage } from '../../../../src/main/Preferences/Application/EffectiveLanguage';

describe('EffectiveLanguage', () => {
    it('A1 uses the stored language first', () => {
        expect(EffectiveLanguage.of('fr', ['en-GB'])).toBe('fr');
    });

    it('A1 follows the first preferred system language that is English or French', () => {
        expect(EffectiveLanguage.of(null, ['de-DE', 'fr-FR', 'en-US'])).toBe('fr');
        expect(EffectiveLanguage.of(null, ['en_GB'])).toBe('en');
        expect(EffectiveLanguage.of(null, ['FR'])).toBe('fr');
    });

    it('A1 falls back to English', () => {
        expect(EffectiveLanguage.of(null, ['de-DE', 'ja'])).toBe('en');
        expect(EffectiveLanguage.of(null, [])).toBe('en');
    });
});
