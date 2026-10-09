import { describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { DefaultStageTemplate } from '../../../../src/main/Domain/Studio/DefaultStageTemplate';
import { DeclaredInTheFuture } from '../../../../src/main/Domain/Studio/Exception/DeclaredInTheFuture';
import { InstrumentalHasLyrics } from '../../../../src/main/Domain/Studio/Exception/InstrumentalHasLyrics';
import { InvalidIswc } from '../../../../src/main/Domain/Studio/Exception/InvalidIswc';
import { PreviewOutOfRange } from '../../../../src/main/Domain/Studio/Exception/PreviewOutOfRange';
import { UnknownLanguage } from '../../../../src/main/Domain/Studio/Exception/UnknownLanguage';
import { Iswc } from '../../../../src/main/Domain/Studio/Iswc';
import { Lyrics, LYRICS_MAX } from '../../../../src/main/Domain/Studio/Lyrics';
import { Song } from '../../../../src/main/Domain/Studio/Song';
import { SONG_LANGUAGE_CODES, SongLanguage } from '../../../../src/main/Domain/Studio/SongLanguage';
import { SongMetadata, type SongMetadataInput } from '../../../../src/main/Domain/Studio/SongMetadata';

const NOW = Instant.of('2026-10-09T08:00:00Z');
const TODAY = Day.of('2026-10-09');

const input = (over: Partial<SongMetadataInput> = {}): SongMetadataInput => ({
    versionLabel: null,
    language: null,
    explicit: null,
    instrumental: false,
    previewStartSeconds: null,
    iswc: null,
    publisher: null,
    followPhono: false,
    ...over,
});

const newSong = (): Song => Song.create(newId<'Song'>(), 'She Needs Help', DefaultStageTemplate, NOW);

describe('U3 song release metadata', () => {
    it('starts empty: explicit undecided, not instrumental, PHONO not followed', () => {
        expect(newSong().metadata().toFields()).toEqual({
            versionLabel: null,
            language: null,
            explicit: null,
            instrumental: false,
            previewStart: null,
            iswc: null,
            publisher: null,
            followPhono: false,
        });
    });

    it('stores the version without surrounding brackets, trimmed, and clears an empty one', () => {
        expect(SongMetadata.of(input({ versionLabel: ' (Radio Edit) ' }), null).versionLabel()).toBe('Radio Edit');
        expect(SongMetadata.of(input({ versionLabel: '[Live]' }), null).versionLabel()).toBe('Live');
        expect(SongMetadata.of(input({ versionLabel: '  ' }), null).versionLabel()).toBeNull();
        expect(SongMetadata.of(input({ versionLabel: 'x'.repeat(50) }), null).versionLabel()).toHaveLength(40);
    });

    it('takes a language from the ISO 639-1 list only', () => {
        expect(
            SongMetadata.of(input({ language: 'fr' }), null)
                .language()
                ?.englishName(),
        ).toBe('French');
        expect(() => SongMetadata.of(input({ language: 'fra' }), null)).toThrow(UnknownLanguage);
        expect(() => SongMetadata.of(input({ language: 'FR' }), null)).toThrow(UnknownLanguage);
        expect(SongMetadata.of(input({ language: '' }), null).language()).toBeNull();
    });

    it('keeps explicit yes, no or undecided, and the publisher', () => {
        const metadata = SongMetadata.of(input({ explicit: false, publisher: ' Éditions X ', followPhono: true }), null);
        expect([metadata.explicit(), metadata.publisher(), metadata.followsPhono()]).toEqual([false, 'Éditions X', true]);
    });

    it('accepts a preview start up to the duration minus 30 on songs longer than 1:16', () => {
        expect(() => SongMetadata.of(input({ previewStartSeconds: 10 }), 76)).toThrow(PreviewOutOfRange);
        expect(SongMetadata.of(input({ previewStartSeconds: 47 }), 77).previewStart()).toBe(47);
        expect(() => SongMetadata.of(input({ previewStartSeconds: 48 }), 77)).toThrow(PreviewOutOfRange);
        expect(SongMetadata.of(input({ previewStartSeconds: 222 }), 252).previewStart()).toBe(222);
        expect(() => SongMetadata.of(input({ previewStartSeconds: -1 }), 252)).toThrow(PreviewOutOfRange);
        expect(() => SongMetadata.of(input({ previewStartSeconds: 1.5 }), 252)).toThrow(PreviewOutOfRange);
    });

    it('accepts any preview start from 0 to 5998 while the duration is unknown', () => {
        expect(SongMetadata.of(input({ previewStartSeconds: 5998 }), null).previewStart()).toBe(5998);
        expect(() => SongMetadata.of(input({ previewStartSeconds: 5999 }), null)).toThrow(PreviewOutOfRange);
    });

    it('names the latest start in the refusal', () => {
        let thrown: unknown = null;
        try {
            SongMetadata.of(input({ previewStartSeconds: 300 }), 252);
        } catch (error) {
            thrown = error;
        }
        expect(thrown).toBeInstanceOf(PreviewOutOfRange);
        expect((thrown as PreviewOutOfRange).params).toEqual({ max: '3:42' });
    });
});

describe('U4 ISWC', () => {
    it.each(['T-034.524.680-1', 'T0345246801', 't 034 524 680 1'])('parses %s', (raw) => {
        const iswc = Iswc.of(raw);
        expect(iswc.toString()).toBe('T0345246801');
        expect(iswc.display()).toBe('T-034.524.680-1');
    });

    it.each(['T-034.524.680-2', 'T-034.524.68A-1', 'T034524680', 'X0345246801'])('refuses %s', (raw) => {
        expect(() => Iswc.of(raw)).toThrow(InvalidIswc);
    });
});

describe('song languages', () => {
    it('holds the 184 ISO 639-1 codes with English names', () => {
        expect(SONG_LANGUAGE_CODES).toHaveLength(184);
        expect(SONG_LANGUAGE_CODES.every((code) => /^[a-z]{2}$/u.test(code))).toBe(true);
        expect(SongLanguage.of('en').englishName()).toBe('English');
        expect(SongLanguage.of('es').englishName()).toBe('Spanish');
    });
});

describe('U5 lyrics', () => {
    it('stores LF line ends without trailing spaces, and clears an empty text', () => {
        expect(Lyrics.of('First line  \r\nSecond line\t\r\n\r\nThird\r')?.toString()).toBe('First line\nSecond line\n\nThird');
        expect(Lyrics.of(' \n \r\n')).toBeNull();
        expect(Lyrics.of(null)).toBeNull();
    });

    it('keeps at most 10 000 characters', () => {
        expect(Lyrics.of('a'.repeat(LYRICS_MAX + 10))?.toString()).toHaveLength(LYRICS_MAX);
    });

    it('refuses lyrics on an instrumental, and making a song with lyrics instrumental', () => {
        const song = newSong();
        song.annotate(SongMetadata.of(input({ instrumental: true }), null), NOW);
        expect(() => {
            song.writeLyrics(Lyrics.of('Hello'), NOW);
        }).toThrow(InstrumentalHasLyrics);
        song.writeLyrics(null, NOW);
        const sung = newSong();
        sung.writeLyrics(Lyrics.of('Hello'), NOW);
        expect(() => {
            sung.annotate(SongMetadata.of(input({ instrumental: true }), null), NOW);
        }).toThrow(InstrumentalHasLyrics);
        expect(sung.lyrics()?.toString()).toBe('Hello');
    });
});

describe('U6 SACEM declaration', () => {
    it('records today or a past day, refuses tomorrow, and clears', () => {
        const song = newSong();
        expect(() => {
            song.declareToSacem(TODAY.plus(1), TODAY, NOW);
        }).toThrow(DeclaredInTheFuture);
        song.declareToSacem(TODAY, TODAY, NOW);
        expect(song.sacemDeclaredOn()?.toString()).toBe('2026-10-09');
        song.declareToSacem(null, TODAY, NOW);
        expect(song.sacemDeclaredOn()).toBeNull();
    });
});
