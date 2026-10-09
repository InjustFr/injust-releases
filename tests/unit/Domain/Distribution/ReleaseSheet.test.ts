import { describe, expect, it } from 'vitest';
import { CopyTarget, CopyText } from '../../../../src/main/Domain/Distribution/CopyText';
import { CoverCheck } from '../../../../src/main/Domain/Distribution/CoverCheck';
import { ExplicitWords } from '../../../../src/main/Domain/Distribution/ExplicitWords';
import { LyricsLint } from '../../../../src/main/Domain/Distribution/LyricsLint';
import { MasterCheck } from '../../../../src/main/Domain/Distribution/MasterCheck';
import { ReleaseSheet } from '../../../../src/main/Domain/Distribution/ReleaseSheet';
import { SacemWork } from '../../../../src/main/Domain/Distribution/SacemWork';
import type { SheetField } from '../../../../src/main/Domain/Distribution/SheetField';
import { TitleLint } from '../../../../src/main/Domain/Distribution/TitleLint';
import { UpcCheckDigit } from '../../../../src/main/Domain/Distribution/UpcCheckDigit';
import { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { Lyrics } from '../../../../src/main/Domain/Studio/Lyrics';
import { SongLanguage } from '../../../../src/main/Domain/Studio/SongLanguage';
import { SongTraits } from '../../../../src/main/Domain/Studio/SongTraits';
import { NOW, completeSingle, creditsOf, demoEp, golden, ids, input, person, release, song } from './SheetWorld';

const checkKeys = (title: string): string[] => TitleLint.checks(title).map((check) => check.key);
const lyricChecks = (text: string) => {
    const lyrics = Lyrics.of(text);
    if (lyrics === null) {
        throw new Error('empty lyrics');
    }
    return LyricsLint.checks(lyrics);
};
const fieldsOf = (sheet: ReleaseSheet, key: string): SheetField[] =>
    [...sheet.releaseFields, ...sheet.tracks.flatMap((track) => track.fields), ...sheet.works.flatMap((work) => work.fields)].filter(
        (field) => field.key === key,
    );
const first = (sheet: ReleaseSheet, key: string): SheetField => {
    const field = fieldsOf(sheet, key)[0];
    if (field === undefined) {
        throw new Error(`No ${key}`);
    }
    return field;
};

describe('U10 golden sheets', () => {
    it('lays out the demo EP field by field: values, copy texts, states and checks', async () => {
        await expect(golden(ReleaseSheet.of(demoEp().input))).toMatchFileSnapshot('golden/demo-ep.json');
    });

    it('lays out a single with everything filled: nothing to fill and no check', async () => {
        const sheet = ReleaseSheet.of(completeSingle());
        await expect(golden(sheet)).toMatchFileSnapshot('golden/complete-single.json');
        expect(sheet.counts()).toEqual({ toFill: 0, checks: 0, worksToDeclare: 1 });
        const all = [
            ...sheet.releaseFields,
            ...sheet.tracks.flatMap((track) => track.fields),
            ...sheet.works.flatMap((work) => work.fields),
        ];
        expect(all.filter((field) => field.state === 'missing')).toEqual([]);
        expect(all.flatMap((field) => field.checks)).toEqual([]);
    });
});

describe('U11 checks', () => {
    it.each([
        ['Song (feat. X)', ['title.feat']],
        ['Song ft. X', ['title.feat']],
        ['Song - Radio Edit', ['title.version']],
        ['Song (Acoustic Version)', ['title.version']],
        ['Song [2027]', ['title.year']],
        ['Song by Injust', ['title.by']],
        ['Song - EP', ['title.by']],
        ['Featherweight', []],
        ['Live Forever', []],
        ['Lifted', []],
    ])('(a) title "%s" gives %j', (title, keys) => {
        expect(checkKeys(title)).toEqual(keys);
    });

    it('(a) names the version found in the title', () => {
        expect(TitleLint.checks('Song (Radio Edit)')[0]?.params).toEqual({ version: 'Radio Edit' });
    });

    it('(b) checks the GS1 digit of a UPC-A or an EAN-13', () => {
        expect(UpcCheckDigit.isValid('036000291452')).toBe(true);
        expect(UpcCheckDigit.isValid('4006381333931')).toBe(true);
        expect(UpcCheckDigit.isValid('036000291453')).toBe(false);
        expect(UpcCheckDigit.isValid('4006381333932')).toBe(false);
        expect(UpcCheckDigit.isValid('12345')).toBe(false);
    });

    it('(c) takes the language of most titles and notes a mix', () => {
        const a = song(ids.lsfu, 'A', { language: 'fr' });
        const b = song(ids.snh, 'B', { language: 'en' });
        const c = song('01JC0000000000000000000000' as typeof ids.lsfu, 'C', { language: 'en' });
        const sheet = ReleaseSheet.of(input(release(ids.ep, 'EP', 'ep', '2027-09-17', [a, b, c]), [a, b, c]));
        const field = first(sheet, 'release.language');
        expect([field.value, field.copy]).toEqual([{ type: 'language', code: 'en' }, 'English']);
        expect(field.checks.map((check) => [check.key, check.params])).toEqual([
            ['language.mixed', { languages: 'fr, en' }],
            ['language.locked', {}],
        ]);
    });

    it('(c) asks a language from the first song without one, and an instrumental takes its title language', () => {
        const a = song(ids.lsfu, 'A', { language: 'fr', instrumental: true });
        const b = song(ids.snh, 'B');
        const sheet = ReleaseSheet.of(input(release(ids.ep, 'EP', 'ep', null, [a, b]), [a, b]));
        expect(first(sheet, 'release.language').edit).toEqual({ type: 'release-info', songId: ids.snh, field: 'language' });
        expect(first(sheet, 'release.language').copy).toBe('French');
    });

    it('(d, e) asks to decide explicit, and flags a title word stores treat as explicit', () => {
        const sheet = ReleaseSheet.of(demoEp().input);
        const explicit = fieldsOf(sheet, 'track.explicit');
        expect(explicit.map((field) => [field.state, field.checks.map((check) => check.key)])).toEqual([
            ['missing', ['explicit.undecided', 'explicit.titleWord']],
            ['ok', []],
        ]);
        expect(ExplicitWords.find('Life’s So Fucked Up')).toBe('Fucked');
        expect(ExplicitWords.find('Encülé')).toBe('Encülé');
        expect(ExplicitWords.find('Dickens and Shitake')).toBeNull();
        expect(ExplicitWords.find('PUTAIN de mood')).toBe('PUTAIN');
    });

    it('(f) notes Apple Music’s producer and performer', () => {
        const a = song(ids.lsfu, 'A');
        const sheet = ReleaseSheet.of(input(release(ids.single, 'A', 'single', null, [a]), [a]));
        expect(first(sheet, 'track.producer').checks.map((check) => check.key)).toEqual(['apple.producer']);
        expect(first(sheet, 'track.performers').checks.map((check) => check.key)).toEqual(['apple.performer']);
    });

    it('(g) asks each songwriter’s legal name, and a writer at all', () => {
        const sheet = ReleaseSheet.of(demoEp().input);
        expect(
            fieldsOf(sheet, 'track.songwriters').map((field) => [field.state, field.copy, field.checks.map((check) => check.params)]),
        ).toEqual([
            ['ok', 'Louis Example', []],
            ['missing', null, [{ name: 'Guest Writer' }]],
            ['missing', null, [{}]],
        ]);
    });

    it('(i) notes a preview start too late or on a short song', () => {
        const late = song(ids.lsfu, 'A', { previewStartSeconds: 100 });
        late.characterize(SongTraits.of({ bpm: null, key: null, tuning: null, durationSeconds: 120 }), NOW);
        const sheet = ReleaseSheet.of(input(release(ids.single, 'A', 'single', null, [late]), [late]));
        expect(first(sheet, 'track.preview').checks.map((check) => [check.key, check.params])).toEqual([
            ['preview.pastEnd', { time: '1:30' }],
        ]);
        const short = song(ids.snh, 'B', { previewStartSeconds: 10 });
        short.characterize(SongTraits.of({ bpm: null, key: null, tuning: null, durationSeconds: 70 }), NOW);
        const shortSheet = ReleaseSheet.of(input(release(ids.single, 'B', 'single', null, [short]), [short]));
        expect(first(shortSheet, 'track.preview').checks.map((check) => check.key)).toEqual(['preview.tooShort']);
    });

    it.each([
        ['[Chorus]\nHello', 'lyrics.sections', { line: '[Chorus]' }],
        ['Refrain :\nHello', 'lyrics.sections', { line: 'Refrain :' }],
        ['Couplet 2\nHello', 'lyrics.sections', { line: 'Couplet 2' }],
        ['Hello x2', 'lyrics.repeats', { mark: 'x2' }],
        ['Hello (×2)', 'lyrics.repeats', { mark: '(×2)' }],
        ['Hello 2x', 'lyrics.repeats', { mark: '2x' }],
        ['hello\nworld\nFine', 'lyrics.lowercase', { n: 2 }],
        ['Louis: hello', 'lyrics.speaker', {}],
    ])('(j) lyrics %j give %s', (text, key, params) => {
        expect(lyricChecks(text).find((check) => check.key === key)?.params).toEqual(params);
    });

    it('(j) leaves clean lyrics alone', () => {
        expect(lyricChecks('I keep falling\nUp again, 2 times\nBox and axe')).toEqual([]);
    });

    it('(k) checks the cover: size, square, JPEG, RGB', () => {
        const keys = (header: Parameters<typeof CoverCheck.checks>[0]) => CoverCheck.checks(header).map((check) => check.key);
        expect(keys({ format: 'jpeg', width: 3000, height: 3000, colour: 'rgb' })).toEqual([]);
        expect(keys({ format: 'jpeg', width: 2400, height: 2400, colour: 'rgb' })).toEqual(['cover.small']);
        expect(keys({ format: 'jpeg', width: 800, height: 800, colour: 'rgb' })).toEqual(['cover.tooSmall']);
        expect(keys({ format: 'png', width: 3000, height: 2000, colour: 'cmyk' })).toEqual([
            'cover.small',
            'cover.notSquare',
            'cover.notJpeg',
            'cover.colour',
        ]);
        expect(CoverCheck.checks({ format: 'jpeg', width: 3000, height: 3000, colour: 'grey' })[0]?.level).toBe('file');
    });

    it('(l, m) checks the final master and its duration', () => {
        const keys = (header: Parameters<typeof MasterCheck.checks>[0]) =>
            MasterCheck.checks(header).map((check) => [check.key, check.params]);
        expect(keys({ format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 2, seconds: 200 })).toEqual([]);
        expect(keys({ format: 'flac', sampleRate: 22050, bitDepth: 16, channels: 2, seconds: 200 })).toEqual([
            ['audio.rate', { rate: '22.05', bits: 16 }],
        ]);
        expect(keys({ format: 'mp3', sampleRate: 44100, bitDepth: null, channels: 2, seconds: null })).toEqual([
            ['audio.format', { format: 'mp3' }],
        ]);
        expect(MasterCheck.durationCheck(200, { format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 2, seconds: 201 })).toBeNull();
        expect(
            MasterCheck.durationCheck(200, { format: 'wav', sampleRate: 48000, bitDepth: 24, channels: 2, seconds: 201.6 })?.params,
        ).toEqual({
            master: '3:22',
            song: '3:20',
        });
    });

    it('(n) asks to reuse the ISRC of a single that is out (W10)', () => {
        const sheet = ReleaseSheet.of(demoEp().input);
        expect(first(sheet, 'track.isrc').checks.map((check) => [check.key, check.params])).toEqual([
            ['isrc.reuse', { isrc: 'FRX202700001', single: 'Life’s So Fucked Up' }],
        ]);
        const fresh = demoEp();
        fresh.songs.lsfu.assignIsrc(null, NOW);
        expect(first(ReleaseSheet.of(fresh.input), 'track.isrc').checks.map((check) => check.key)).toEqual(['isrc.copy']);
    });

    it('says the release was out before it was entered', () => {
        const a = song(ids.lsfu, 'A');
        const old = release(ids.single, 'A', 'single', '2026-12-04', [a]);
        expect(first(ReleaseSheet.of(input(old, [a])), 'release.previous')).toMatchObject({
            value: { type: 'day', day: '2026-12-04' },
            copy: '2026-12-04',
        });
        const next = release(ids.single, 'A', 'single', '2027-03-05', [a]);
        expect(first(ReleaseSheet.of(input(next, [a])), 'release.previous').copy).toBe('No');
    });
});

describe('U12 SACEM works', () => {
    it('lists each undeclared song with roles and shares in SACEM’s notation', () => {
        const me = person(ids.me, 'Injust', { legalName: 'Louis Example', sacemMember: true });
        const guest = person(ids.guest, 'Guest', { legalName: 'Guest Person' });
        const a = song(ids.lsfu, 'A', { instrumental: true, publisher: 'Éditions X' }, 905);
        const credits = creditsOf(
            ids.lsfu,
            [me, guest],
            [
                { contributorId: me.id(), lyrics: false, music: true, shareBp: 5000 },
                { contributorId: guest.id(), lyrics: false, music: true, shareBp: 5000 },
            ],
            [],
            true,
        );
        const sheet = ReleaseSheet.of(
            input(release(ids.single, 'A', 'single', null, [a]), [a], { people: [me, guest], songCredits: [credits] }),
        );
        expect(fieldsOf(sheet, 'work.share').map((field) => field.copy)).toEqual(['50.00', '50.00']);
        expect(fieldsOf(sheet, 'work.role').map((field) => field.copy)).toEqual(['Compositeur', 'Compositeur']);
        expect([first(sheet, 'work.genre').copy, first(sheet, 'work.status').copy]).toEqual(['Instrumental', 'Éditée']);
        expect(first(sheet, 'work.duration').checks.map((check) => check.key)).toEqual(['sacem.tooLong']);
        expect(first(sheet, 'work.creator').checks.map((check) => [check.key, check.params])).toEqual([
            ['sacem.memberIds', { name: 'Injust' }],
        ]);
    });

    it('gives the roles and genre a chanson takes', () => {
        expect(SacemWork.role({ contributorId: ids.me, lyrics: true, music: true, shareBp: null })).toBe('Auteur et compositeur');
        expect(SacemWork.role({ contributorId: ids.me, lyrics: true, music: false, shareBp: null })).toBe('Auteur');
        expect([SacemWork.genre(false), SacemWork.status(null)]).toEqual(['Chanson', 'Inédite']);
    });

    it.each([
        ['lsfu-master-002.wav', true],
        ['lsfu-master-0002.wav', false],
        ['lsfu master.wav', false],
        ['lsfu.WAV', false],
    ])('checks the attachment name %s', (name, fits) => {
        expect(SacemWork.fileNameFits(name)).toBe(fits);
    });

    it('folds declared songs away and offers the plan step only when all are declared and it is open', () => {
        const demo = demoEp();
        demo.songs.lsfu.declareToSacem(Day.of('2027-08-01'), Day.of('2027-08-20'), NOW);
        const partly = ReleaseSheet.of(demo.input);
        expect([
            partly.works.map((work) => work.song.title()),
            partly.declared.map((entry) => entry.on.toString()),
            partly.stepToTick,
        ]).toEqual([['She Needs Help - Radio Edit'], ['2027-08-01'], null]);
        demo.songs.snh.declareToSacem(Day.of('2027-08-02'), Day.of('2027-08-20'), NOW);
        const all = ReleaseSheet.of(demo.input);
        const step = demo.input.plan.step(StepKey.SacemDeclared);
        expect(all.stepToTick).toEqual({ stepId: step?.id(), title: null });
        expect(all.counts().worksToDeclare).toBe(0);
        demo.input.plan.setStepStatus(step?.id() ?? ('' as never), WorkStatus.Done, NOW);
        expect(ReleaseSheet.of(demo.input).stepToTick).toBeNull();
    });
});

describe('U14 copy texts', () => {
    it('writes dates, durations, languages, booleans and shares the way the forms want them', () => {
        expect([CopyText.duration(59), CopyText.duration(252), CopyText.duration(725)]).toEqual(['0:59', '4:12', '12:05']);
        expect(CopyText.day(Day.of('2027-07-30'))).toBe('2027-07-30');
        expect(CopyText.language(SongLanguage.of('fr'))).toBe('French');
        expect([CopyText.boolean(true, CopyTarget.DistroKid), CopyText.boolean(false, CopyTarget.Sacem)]).toEqual(['Yes', 'Non']);
        expect([CopyText.share(5000), CopyText.share(3334), CopyText.share(10000)]).toEqual(['50.00', '33.34', '100.00']);
    });
});
