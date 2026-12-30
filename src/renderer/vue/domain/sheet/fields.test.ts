import { describe, expect, it } from 'vitest';
import type { SheetFieldView } from '../../../../contract/views';
import { createDayFormat } from '../dates/days';
import { createI18nFor } from '../../i18n/index';
import { languageName } from '../songs/languages';
import { checkText, copyReason, emptyText, missingKey, sheetRows, valueText, type SheetWords } from './fields';

const wordsIn = (language: 'en' | 'fr'): SheetWords => {
    const i18n = createI18nFor(language).global;
    const format = createDayFormat(language);
    return {
        t: (key, params = {}, plural) => (plural === undefined ? i18n.t(key, params) : i18n.t(key, params, plural)),
        dayYear: (day) => format.dayYear(day),
        number: (value, digits) => format.number(value, digits),
        language: (code) => languageName(code, language),
        list: (names) => format.list(names),
    };
};

const en = wordsIn('en');
const fr = wordsIn('fr');

const field = (over: Partial<SheetFieldView>): SheetFieldView => ({
    key: 'release.title',
    value: { type: 'none' },
    copy: null,
    state: 'ok',
    checks: [],
    edit: null,
    subject: null,
    ...over,
});

describe('Sheet fields (U10, U14)', () => {
    it('shows each kind of value in the app’s language', () => {
        expect(valueText(field({ value: { type: 'text', text: 'Untitled EP' } }), en)).toBe('Untitled EP');
        expect(valueText(field({ key: 'release.date', value: { type: 'day', day: '2027-09-17' } }), en)).toBe('Fri 17 Sep 2027');
        expect(valueText(field({ key: 'release.previous', value: { type: 'day', day: '2023-03-10' } }), en)).toBe(
            'Yes, first released Fri 10 Mar 2023',
        );
        expect(valueText(field({ value: { type: 'duration', seconds: 252 } }), en)).toBe('4:12');
        expect(valueText(field({ value: { type: 'boolean', value: false } }), en)).toBe('No');
        expect(valueText(field({ value: { type: 'boolean', value: true } }), fr)).toBe('Oui');
        expect(valueText(field({ value: { type: 'language', code: 'fr' } }), en)).toBe('French');
        expect(valueText(field({ value: { type: 'language', code: 'fr' } }), fr)).toBe('Français');
        expect(valueText(field({ value: { type: 'count', n: 5 } }), en)).toBe('5');
        expect(valueText(field({ value: { type: 'share', bp: 5000 } }), en)).toBe('50.00 %');
        expect(valueText(field({ value: { type: 'share', bp: 3334 } }), fr)).toBe('33,34 %');
        expect(valueText(field({ value: { type: 'file', name: 'cover.jpg', facts: '3000 × 3000 px, JPEG' } }), en)).toBe(
            'cover.jpg, 3000 × 3000 px, JPEG',
        );
        expect(valueText(field({ value: { type: 'file', name: 'cover.jpg', facts: null } }), en)).toBe('cover.jpg');
        expect(valueText(field({ value: { type: 'lines', text: 'One\nTwo' } }), en)).toBe('2 lines.');
        expect(valueText(field({ value: { type: 'lines', text: 'One' } }), fr)).toBe('1 ligne.');
        expect(valueText(field({ value: { type: 'none' } }), en)).toBe('');
    });

    it('writes the performing-rights row without a middle dot', () => {
        expect(valueText(field({ key: 'track.pro', value: { type: 'text', text: 'SACEM, 00123456789' }, copy: '00123456789' }), en)).toBe(
            'SACEM, IPI 00123456789',
        );
        expect(valueText(field({ key: 'track.pro', value: { type: 'text', text: 'SACEM' }, copy: null }), en)).toBe(
            'SACEM member, IPI not recorded',
        );
    });

    it('says what DistroKid does with an empty optional field, and why its copy button is off', () => {
        expect(emptyText({ key: 'release.label' }, en)).toBe('DistroKid’s default');
        expect(emptyText({ key: 'release.upc' }, en)).toBe('DistroKid assigns one.');
        expect(emptyText({ key: 'track.isrc' }, fr)).toBe('DistroKid en génère un.');
        expect(emptyText({ key: 'track.version' }, en)).toBe('—');
        expect(copyReason({ key: 'release.upc', copy: null })).toBe('sheet.copyDistroKid');
        expect(copyReason({ key: 'track.version', copy: null })).toBe('sheet.copyNothing');
        expect(copyReason({ key: 'track.version', copy: 'Radio Edit' })).toBeNull();
        expect(missingKey({ key: 'track.explicit' })).toBe('sheet.notDecided');
        expect(missingKey({ key: 'release.genre' })).toBe('sheet.notSet');
    });

    it('words every check, with plurals, colours, languages and sample rates', () => {
        const check = (key: string, params: Record<string, string | number> = {}) => ({ key, level: 'note' as const, params });
        expect(checkText(check('title.version', { version: 'Radio Edit' }), en)).toBe('Put “Radio Edit” in the version field.');
        expect(checkText(check('lyrics.lowercase', { n: 1 }), en)).toBe('1 line starts with a lowercase letter.');
        expect(checkText(check('lyrics.lowercase', { n: 3 }), fr)).toBe('3 lignes commencent par une minuscule.');
        expect(checkText(check('cover.colour', { colour: 'cmyk' }), en)).toBe('The artwork is in CMYK: save it in RGB.');
        expect(checkText(check('cover.colour', { colour: 'grey' }), fr)).toBe('La pochette est en niveaux de gris : enregistre-la en RVB.');
        expect(checkText(check('language.mixed', { languages: 'fr, en' }), en)).toBe(
            'The songs are in French and English. DistroKid takes one language per release: the language of most titles.',
        );
        expect(checkText(check('audio.rate', { rate: '22.05', bits: 8 }), fr)).toBe(
            '22,05 kHz, 8 bits : DistroKid demande au moins 44,1 kHz, 16 bits.',
        );
        expect(checkText(check('audio.rate', { rate: '22.05' }), en)).toBe('22.05 kHz: DistroKid needs at least 44.1 kHz, 16-bit.');
        expect(checkText(check('isrc.copy', { single: 'Life’s So Fucked Up' }), en)).toBe(
            'Copy the ISRC of Life’s So Fucked Up from DistroKid first.',
        );
        expect(checkText(check('explicit.titleWord', { word: 'Fucked' }), en)).toBe(
            '“Fucked” in the title counts as explicit for the stores.',
        );
    });

    it('shows a repeated label once and indents the details of a creator', () => {
        const writer = { contributorId: 'c1' };
        const rows = sheetRows([
            field({ key: 'track.songwriters', subject: writer }),
            field({ key: 'track.songwriters', subject: { contributorId: 'c2' } }),
            field({ key: 'work.creator', subject: writer }),
            field({ key: 'work.role', subject: writer }),
            field({ key: 'work.share', subject: writer }),
        ]);
        expect(rows.map((row) => [row.label, row.sub])).toEqual([
            [true, false],
            [false, false],
            [true, false],
            [true, true],
            [true, true],
        ]);
    });
});
