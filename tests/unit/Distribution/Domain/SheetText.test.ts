import { describe, expect, it } from 'vitest';
import { ReleaseSheet } from '../../../../src/main/Distribution/Domain/ReleaseSheet';
import { SHEET_FIELD_KEYS } from '../../../../src/main/Distribution/Domain/SheetField';
import { SheetText } from '../../../../src/main/Distribution/Domain/SheetText';
import { Day } from '../../../../src/main/Shared/Domain/Day';
import { MessageSheetLabels } from '../../../../src/main/Shared/Presentation/Window/i18n/MessageSheetLabels';
import { NOW, demoEp } from './SheetWorld';

const labels = new MessageSheetLabels();

describe('U15 the sheet as text', () => {
    it.each(['en', 'fr'] as const)('writes the demo EP in %s, DistroKid then SACEM, with the copy texts as values', async (language) => {
        const demo = demoEp();
        demo.songs.snh.declareToSacem(Day.of('2027-08-02'), Day.of('2027-08-20'), NOW);
        const text = SheetText.of(ReleaseSheet.of(demo.input), labels.labels(language));
        await expect(text).toMatchFileSnapshot(`golden/demo-ep.${language}.txt`);
        expect(text.indexOf('DistroKid')).toBeLessThan(text.indexOf(language === 'en' ? '\nSACEM\n' : '\nSacem\n'));
        expect(text).toContain(language === 'en' ? 'Release title: Untitled EP' : 'Titre de la sortie\u00a0: Untitled EP');
    });

    it('labels every field of the sheet in English and French', () => {
        for (const language of ['en', 'fr'] as const) {
            const table = labels.labels(language);
            for (const key of SHEET_FIELD_KEYS) {
                expect(table.field(key), `${language} ${key}`).not.toBe(key);
            }
        }
        expect(labels.labels('en').line(labels.labels('en').field('release.title'), 'Untitled EP')).toBe('Release title: Untitled EP');
    });

    it('names the file after the release, in the app’s language', () => {
        expect(labels.fileName('en', 'Untitled EP')).toBe('Untitled EP release sheet.txt');
        expect(labels.fileName('fr', 'Untitled EP')).toBe('Fiche de sortie Untitled EP.txt');
    });
});
