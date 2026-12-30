import { describe, expect, it } from 'vitest';
import { createDayFormat } from '../dates/days';
import { createI18nFor } from '../../i18n/index';
import { languageName } from '../songs/languages';
import { songDetail } from '../../testing/fixtures';
import { infoSummary, metadataRequest, previewLimit, type InfoWords } from './releaseInfo';

const wordsIn = (language: 'en' | 'fr'): InfoWords => {
    const i18n = createI18nFor(language).global;
    const format = createDayFormat(language);
    return {
        t: (key, params = {}) => i18n.t(key, params),
        language: (code) => languageName(code, language),
        dayYear: (day) => format.dayYear(day),
    };
};

describe('Release info on the song page (U3, U4, U6)', () => {
    it('limits the preview start to the duration minus 30 s, above 1:16 (U3)', () => {
        expect(previewLimit(null)).toEqual({ kind: 'any', max: 5998 });
        expect(previewLimit(76)).toEqual({ kind: 'none' });
        expect(previewLimit(77)).toEqual({ kind: 'until', max: 47 });
        expect(previewLimit(252)).toEqual({ kind: 'until', max: 222 });
    });

    it('sums up the release info in sentences', () => {
        const song = songDetail({
            metadata: {
                versionLabel: null,
                language: 'fr',
                explicit: null,
                instrumental: false,
                previewStartSeconds: 65,
                iswc: null,
                publisher: null,
                followPhono: false,
            },
            sacemDeclaredOn: null,
        });
        expect(infoSummary(song, wordsIn('en')).join(' ')).toBe(
            'No version. French. Explicit not decided. Not instrumental. Preview from 1:05. ISWC not recorded. Unpublished (inédite). SACEM: not declared yet.',
        );
        expect(infoSummary({ ...song, sacemDeclaredOn: '2027-07-12' }, wordsIn('fr')).at(-1)).toBe(
            'Sacem : déclarée le lun. 12 juil. 2027.',
        );
    });

    it('sends every field back for an Undo', () => {
        const song = songDetail();
        expect(metadataRequest(song)).toEqual({ songId: song.id, ...song.metadata });
    });
});
