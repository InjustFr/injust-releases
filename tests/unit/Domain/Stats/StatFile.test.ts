import { afterAll, describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { DomainException } from '../../../../src/main/Domain/Shared/Exception/DomainException';
import type { MetricValues } from '../../../../src/main/Domain/Stats/Metrics';
import { StatFile } from '../../../../src/main/Domain/Stats/StatFile';
import { StatText } from '../../../../src/main/Domain/Stats/StatText';
import { excelFrInstagram, SAMPLE, sampleBytes, samplesFingerprint } from '../../../support/StatsFixtures';

const TODAY = Day.of('2026-10-01');
const BEFORE = samplesFingerprint();

const parse = (name: string, text: string, today: Day = TODAY): StatFile => StatFile.parse(name, text, today);

const sample = (name: string, today: Day = TODAY): StatFile =>
    parse(name.split('/').at(-1) ?? name, StatText.decode(sampleBytes(name)).text, today);

const refusal = (run: () => unknown): string => {
    try {
        run();
    } catch (error) {
        if (error instanceof DomainException) {
            return `${error.key} ${JSON.stringify(error.params)}`;
        }
        throw error;
    }
    return 'parsed';
};

const metrics = (file: StatFile, index = 0): MetricValues => file.records[index]?.metrics.toRecord() ?? {};

describe('StatFile on the 13 samples (N3, N4, N5)', () => {
    afterAll(() => {
        expect(samplesFingerprint()).toEqual(BEFORE);
    });

    it('reads the Spotify audience timeline: one artist row per day, as of its last day', () => {
        const file = sample(SAMPLE.audience);
        expect([file.format, file.records.length, file.asOf.toString(), file.period, file.unreadableValues]).toEqual([
            's4a_audience',
            122,
            '2026-09-30',
            null,
            0,
        ]);
        expect(file.records[0]).toMatchObject({ source: 'spotify', grain: 'artist_day', externalKey: 'artist' });
        expect(metrics(file)).toEqual({ saves: 9, streams: 83, listeners: 50, monthly_listeners: 1816, followers: 415, playlist_adds: 3 });
    });

    it('reads the Spotify songs tables: titles with commas and quotes, the period from the name, as of the import day', () => {
        const file = sample(SAMPLE.songs28);
        expect([file.format, file.period, file.asOf.toString()]).toEqual(['s4a_songs', '28day', '2026-10-01']);
        expect(file.records.map((record) => record.label)).toEqual([
            'Rouge Néon',
            'Les Heures Creuses',
            'Sans Filet',
            'Cendres, encore',
            'Quai "Nord"',
        ]);
        expect(file.records[4]?.externalKey).toBe('quai "nord"|2025-11-21');
        expect(file.records[0]?.songHint?.releaseDate?.toString()).toBe('2026-05-15');
        expect(sample(SAMPLE.songsAll).period).toBe('all');
        expect(parse('ExampleArtist-songs-12months-2026-09-28.csv', 'song,streams,release_date\n"A",1,2026-01-02\n').asOf.toString()).toBe(
            '2026-09-28',
        );
        expect(parse('songs.csv', 'song,streams,release_date\n').period).toBe('unknown');
    });

    it('reads a song timeline, which needs Louis to pick the song', () => {
        const file = sample(SAMPLE.timeline);
        expect([file.format, file.needsSong(), file.records.length, file.asOf.toString()]).toEqual([
            's4a_song_timeline',
            true,
            84,
            '2026-10-01',
        ]);
        expect(StatFile.songHintOf('Sans Filet-timeline.csv')).toBe('Sans Filet');
        expect(StatFile.songHintOf('Sans Filet-timeline (2).csv')).toBe('Sans Filet');
    });

    it('reads the current Instagram export: reels and a carousel, multi-line captions, as of the end of the file name', () => {
        const file = sample(SAMPLE.instagram);
        expect([file.format, file.records.length, file.asOf.toString(), file.dayFirst]).toEqual(['ig_posts', 7, '2026-09-28', false]);
        expect(file.records.map((record) => [record.externalKey, record.publishedAt, record.isVideo])).toEqual([
            ['18000000000000001', '2026-07-08 18:02', true],
            ['18000000000000002', '2026-07-09 19:30', true],
            ['18000000000000003', '2026-07-10 09:05', true],
            ['18000000000000004', '2026-07-10 13:10', true],
            ['18000000000000005', '2026-07-10 20:45', true],
            ['18000000000000006', '2026-07-02 12:00', false],
            ['18000000000000007', '2026-07-11 00:30', true],
        ]);
        expect(file.records[0]?.label).toBe('Rouge Néon — dehors maintenant 🔴 lien en bio #rockindé #altrock');
        expect(metrics(file)).toEqual({
            views: 5120,
            reach: 3310,
            likes: 241,
            comments: 18,
            shares: 37,
            saves: 44,
            follows: 9,
            duration_seconds: 24,
        });
    });

    it('reads the French Instagram export onto the same keys as the English one', () => {
        const english = sample(SAMPLE.instagram);
        const french = sample(SAMPLE.instagramFr);
        expect(french.records.map((record) => record.externalKey)).toEqual(english.records.slice(0, 4).map((record) => record.externalKey));
        expect(french.records.map((record) => record.day?.toString())).toEqual(
            english.records.slice(0, 4).map((record) => record.day?.toString()),
        );
        expect(metrics(french).likes).toBe(244);
    });

    it('reads the legacy Instagram export: Plays count as views for reels, Impressions never do', () => {
        const file = sample(SAMPLE.instagramLegacy);
        expect([file.asOf.toString(), metrics(file).views, metrics(file).impressions]).toEqual(['2025-11-30', 2600, 2100]);
        const image = parse(
            'legacy.csv',
            '"Post ID",Description,"Duration (sec)","Publish time","Post type",Impressions,Plays\n1,"x",0,11/18/2025 18:00,IG image,500,40\n',
        );
        expect(image.records[0]?.metrics.get('views')).toBeNull();
        expect(image.records[0]?.isVideo).toBe(false);
    });

    it('reads TikTok’s yearless content and overview against the export day', () => {
        const content = sample(SAMPLE.tiktokContent);
        expect([content.format, content.asOf.toString(), content.records.map((record) => record.externalKey)]).toEqual([
            'tt_content',
            '2026-09-28',
            ['7500000000000000001', '7500000000000000003', '7500000000000000004', '7500000000000000007'],
        ]);
        expect(content.records[2]?.label).toBeNull();
        expect(metrics(content, 1)).toEqual({ views: 15210, likes: 522, comments: 31, shares: 40 });
        const overview = sample(SAMPLE.tiktokOverview);
        expect([overview.format, overview.records.length, overview.records[0]?.day?.toString(), overview.asOf.toString()]).toEqual([
            'tt_overview',
            60,
            '2026-07-31',
            '2026-09-28',
        ]);
        const newYear = parse(
            'Content.csv',
            '"Time","Video link","Post time","Total views"\n"January 2","https://x/video/1","December 30","5"\n',
            Day.of('2027-01-03'),
        );
        expect([newYear.asOf.toString(), newYear.records[0]?.day?.toString()]).toEqual(['2027-01-02', '2026-12-30']);
    });

    it('reads YouTube’s table without its Total row, as of the import day', () => {
        const file = sample(SAMPLE.youtubeTable);
        expect([file.format, file.asOf.toString(), file.records.map((record) => [record.externalKey, record.day?.toString()])]).toEqual([
            'yt_table',
            '2026-10-01',
            [
                ['EXAMPLEyt003', '2026-07-10'],
                ['EXAMPLEyt004', '2026-07-10'],
                ['EXAMPLEyt001', '2026-07-08'],
            ],
        ]);
        expect(metrics(file)).toEqual({ views: 4310, impressions: 15020, watch_hours: 18.0021, subscribers: 11, duration_seconds: 18 });
    });

    it.each([
        [SAMPLE.playlists, 'stats.not_imported.playlists {}'],
        [SAMPLE.youtubeChart, 'stats.not_imported.chart {}'],
        [SAMPLE.youtubeTotals, 'stats.not_imported.totals {}'],
    ])('refuses %s with its reason', (name, expected) => {
        expect(refusal(() => sample(name))).toBe(expected);
    });
});

describe('StatFile variants (N2, N4)', () => {
    it('reads an Excel FR re-save: semicolons, day-first dates, spaced thousands, decimal commas', () => {
        const file = parse('Jul-01-2026_Sep-28-2026_1.csv', excelFrInstagram());
        expect([file.delimiter, file.dayFirst, file.unreadableValues]).toEqual([';', true, 0]);
        expect(file.records.map((record) => [record.externalKey, record.publishedAt])).toEqual([
            ['18000000000000001', '2026-07-08 18:02'],
            ['18000000000000003', '2026-07-10 09:05'],
        ]);
        expect(metrics(file)).toMatchObject({ views: 5120, reach: 3310, duration_seconds: 24.5 });
        expect(metrics(file, 1)).toMatchObject({ views: 7400 });
    });

    it('reads the same Instagram file as UTF-16 LE with a byte-order mark and as Windows-1252', () => {
        const text = StatText.decode(sampleBytes(SAMPLE.instagram)).text;
        const utf16 = StatText.decode(Uint8Array.from([0xff, 0xfe, ...Buffer.from(text, 'utf16le')]));
        expect(parse('a.csv', utf16.text).records).toHaveLength(7);
        const latin = Buffer.from('"Post ID","Description","Publish time","Post type","Views"\n1,"Néon', 'latin1');
        const western = StatText.decode(
            Buffer.concat([latin, Buffer.from([0x80]), Buffer.from('",07/08/2026 18:02,IG reel,10\n', 'latin1')]),
        );
        expect(western.encodingNote).toBe('western');
        expect(parse('b.csv', western.text).records[0]?.label).toBe('Néon€');
    });

    it('reads Meta dates per file: month-first, day-first, both refused, and the default by delimiter', () => {
        const meta = (delimiter: string, ...dates: string[]): string =>
            [
                ['Post ID', 'Publish time', 'Post type', 'Views'].join(delimiter),
                ...dates.map((date, index) => [String(index + 1), date, 'IG reel', '1'].join(delimiter)),
            ].join('\n');
        expect(parse('a.csv', meta(',', '01/13/2026 10:00', '02/03/2026 10:00')).records[1]?.day?.toString()).toBe('2026-02-03');
        const dayFirst = parse('a.csv', meta(',', '13/01/2026 10:00', '02/03/2026 10:00'));
        expect([dayFirst.dayFirst, dayFirst.records[1]?.day?.toString()]).toEqual([true, '2026-03-02']);
        expect(refusal(() => parse('mixed.csv', meta(',', '13/01/2026 10:00', '01/13/2026 10:00')))).toBe(
            'stats.ambiguous_dates {"name":"mixed.csv"}',
        );
        expect(parse('a.csv', meta(',', '02/03/2026 10:00')).records[0]?.day?.toString()).toBe('2026-02-03');
        const semicolon = parse('a.csv', meta(';', '02/03/2026 10:00'));
        expect([semicolon.dayFirst, semicolon.records[0]?.day?.toString()]).toEqual([true, '2026-03-02']);
    });

    it('keeps post ids above 2^53 as text', () => {
        const file = parse('a.csv', '"Post ID","Publish time","Post type",Views\n9007199254740993,07/08/2026 18:02,IG reel,5\n');
        expect(file.records[0]?.externalKey).toBe('9007199254740993');
    });

    it('counts negative and unreadable values, which stay unknown', () => {
        const file = parse('a.csv', 'date,streams\n2026-07-10,-5\n2026-07-11,abc\n2026-07-12,n/a\nnot a day,3\n');
        expect(file.unreadableValues).toBe(3);
        expect(file.records.map((record) => record.metrics.get('streams'))).toEqual([null, null, null]);
    });

    it('reads a header-only file as 0 rows, refuses an empty one and one with no header row', () => {
        expect(parse('a.csv', '﻿date,streams\n').records).toEqual([]);
        expect(refusal(() => parse('empty.csv', ''))).toBe('stats.unreadable.empty {"name":"empty.csv"}');
        expect(refusal(() => parse('blank.csv', '﻿  \n'))).toBe('stats.unreadable.empty {"name":"blank.csv"}');
        expect(refusal(() => parse('noheader.csv', ',,\n1,2,3\n'))).toBe('stats.unreadable.no_header {"name":"noheader.csv"}');
    });

    it('keeps one row per key when a file repeats one', () => {
        const file = parse('songs.csv', 'song,streams,release_date\n"A",1,2026-01-02\n"a",2,2026-01-02\n"A",3,2026-02-06\n');
        expect(file.records.map((record) => [record.externalKey, record.metrics.get('streams')])).toEqual([
            ['a|2026-01-02', 1],
            ['a|2026-02-06', 3],
        ]);
    });

    it('refuses a file over 50,000 rows', () => {
        const text = ['date,streams', ...Array.from({ length: 50_001 }, () => '2026-07-10,1')].join('\n');
        expect(refusal(() => parse('big.csv', text))).toBe('stats.too_large {"name":"big.csv"}');
    });

    it('refuses 25 million short lines as soon as the row limit passes, without building them all', () => {
        const text = `Date,Streams\n${'a\n'.repeat(25_000_000)}`;
        const started = performance.now();
        expect(refusal(() => parse('bomb.csv', text))).toBe('stats.too_large {"name":"bomb.csv"}');
        expect(performance.now() - started).toBeLessThan(2_000);
    });

    it('refuses a file whose quote is never closed, instead of merging the rows after it', () => {
        expect(refusal(() => parse('x.csv', 'date,streams\n"2026-01-01,5\n2026-01-02,6\n'))).toBe(
            'stats.unreadable.malformed {"name":"x.csv"}',
        );
    });

    it('reads a date only when the whole value is one', () => {
        const header = 'date,listeners,monthly listeners,monthly active listeners,super listeners,streams,playlist adds,saves,followers';
        const file = parse(
            'ExampleArtist-audience-timeline.csv',
            `${header}\n2026-07-10,1,1,1,1,5,1,1,1\n2026-07-11 extra,1,1,1,1,6,1,1,1\n2026-07-12T10:00:00Z,1,1,1,1,7,1,1,1\n`,
        );
        expect(file.records.map((record) => record.day?.toString())).toEqual(['2026-07-10', '2026-07-12']);
        expect(file.unreadableValues).toBe(1);
    });
});
