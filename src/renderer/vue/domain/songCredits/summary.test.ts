import { describe, expect, it } from 'vitest';
import type { ContributorView } from '../../../../contract/views';
import { createDayFormat } from '../dates/days';
import { createI18nFor } from '../../i18n/index';
import { creditSummary, type CreditWords } from './summary';

const person = (id: string, creditedName: string): ContributorView => ({
    id,
    creditedName,
    legalName: null,
    isSelf: false,
    sacemMember: false,
    ipi: null,
    coad: null,
    songs: 1,
});

const wordsIn = (language: 'en' | 'fr'): CreditWords => {
    const i18n = createI18nFor(language).global;
    const format = createDayFormat(language);
    return { t: (key, params = {}) => i18n.t(key, params), list: (names) => format.list(names), share: (bp) => format.number(bp / 100, 0) };
};

describe('Credits fact on the song page', () => {
    const louis = person('l', 'Louis Example');
    const mastering = person('m', 'Mastering Person');

    it('groups writers by role and performers by person', () => {
        expect(
            creditSummary(
                {
                    writers: [{ contributor: louis, lyrics: true, music: true, shareBp: 10000 }],
                    credits: [
                        { contributor: louis, role: 'producer', instrument: null },
                        { contributor: louis, role: 'performer', instrument: 'Vocals' },
                        { contributor: louis, role: 'performer', instrument: 'Guitar' },
                        { contributor: mastering, role: 'mastering_engineer', instrument: null },
                    ],
                },
                wordsIn('en'),
            ),
        ).toEqual([
            'Lyrics and music: Louis Example (100 %).',
            'Producer: Louis Example.',
            'Performer: Louis Example (Vocals and Guitar).',
            'Mastering engineer: Mastering Person.',
        ]);
    });

    it('says when no one is credited, in French too', () => {
        expect(creditSummary({ writers: [], credits: [] }, wordsIn('fr'))).toEqual(['Personne de crédité pour l’instant.']);
    });
});
