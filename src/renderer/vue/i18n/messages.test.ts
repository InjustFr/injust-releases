import { describe, expect, it } from 'vitest';
import { createI18nFor } from './index';
import { twoFormsCountingZeroAsOne } from './messages';

describe('French plural rule', () => {
    it('counts zero as one with two forms', () => {
        expect([0, 1, 2, 5].map((n) => twoFormsCountingZeroAsOne(n, 2))).toEqual([0, 0, 1, 1]);
    });

    it('keeps a zero form when there are three', () => {
        expect([0, 1, 5].map((n) => twoFormsCountingZeroAsOne(n, 3))).toEqual([0, 1, 2]);
    });

    it('says “dans 0 jour” in French and “in 0 days” in English', () => {
        const fr = createI18nFor('fr').global;
        const en = createI18nFor('en').global;
        expect([0, 1, 2].map((n) => fr.t('common.inDays', { n }, n))).toEqual(['dans 0 jour', 'dans 1 jour', 'dans 2 jours']);
        expect([0, 1, 2].map((n) => en.t('common.inDays', { n }, n))).toEqual(['in 0 days', 'in 1 day', 'in 2 days']);
    });
});
