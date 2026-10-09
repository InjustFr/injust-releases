import { afterAll, describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import type { StatAlias } from '../../../../src/main/Domain/Stats/StatAlias';
import { StatFile } from '../../../../src/main/Domain/Stats/StatFile';
import type { StatMatchContext } from '../../../../src/main/Domain/Stats/StatMatchContext';
import {
    StatsImportPlanner,
    type PlanEntry,
    type PlannedFile,
    type PlannerState,
} from '../../../../src/main/Domain/Stats/StatsImportPlanner';
import type { StatSnapshot } from '../../../../src/main/Domain/Stats/StatSnapshot';
import { StatText } from '../../../../src/main/Domain/Stats/StatText';
import { SAMPLE, sampleBytes, samplesFingerprint } from '../../../support/StatsFixtures';

const BEFORE = samplesFingerprint();

const TODAY = Day.of('2026-10-01');
const NOW = Instant.of('2026-10-01T07:00:00.000Z');

let counter = 0;
const ids = {
    importId: (): Id<'StatImport'> => `01K00000000000000000I${String((counter += 1)).padStart(5, '0')}` as Id<'StatImport'>,
    rowId: (): Id<'StatRow'> => `01K00000000000000000R${String((counter += 1)).padStart(5, '0')}` as Id<'StatRow'>,
};

const song = (title: string, releaseDays: string[] = []) => ({
    id: title as Id<'Song'>,
    title,
    versionLabel: null,
    shelved: false,
    releaseDays: releaseDays.map((day) => Day.of(day)),
});

const CONTEXT: StatMatchContext = {
    today: TODAY,
    songs: [song('Rouge Néon', ['2026-05-15']), song('Les Heures Creuses', ['2026-07-10']), song('Sans Filet', ['2026-07-10'])],
    posts: [
        { key: 'r:2026-07-08', day: Day.of('2026-07-08'), songId: 'Rouge Néon' as Id<'Song'>, status: WorkStatus.Done, order: 1 },
        { key: 'r:2026-07-12', day: Day.of('2026-07-12'), songId: 'Sans Filet' as Id<'Song'>, status: WorkStatus.Todo, order: 2 },
    ],
    platforms: ['instagram', 'tiktok', 'youtube_shorts'],
};

const file = (name: string): StatFile => StatFile.parse(name.split('/').at(-1) ?? name, StatText.decode(sampleBytes(name)).text, TODAY);

const entry = (name: string, over: Partial<PlanEntry> = {}): PlanEntry => {
    const parsed = file(name);
    return {
        file: parsed,
        fileName: name.split('/').at(-1) ?? name,
        entryName: null,
        sha256: name.padEnd(64, '0').slice(0, 64),
        asOf: parsed.asOf,
        period: parsed.period,
        songId: null,
        ...over,
    };
};

const EMPTY: PlannerState = { imported: new Map(), snapshots: [], aliases: [] };

const snapshotsOf = (planned: readonly PlannedFile[], importedAt = NOW): StatSnapshot[] =>
    planned.flatMap((plan) =>
        plan.statImport === null
            ? []
            : plan.statImport.rows().map((row) => ({
                  ...row.toState(),
                  format: plan.entry.file.format,
                  asOf: plan.entry.asOf,
                  period: plan.statImport?.toState().period ?? null,
                  importedAt,
              })),
    );

const plan = (entries: PlanEntry[], state: PlannerState = EMPTY): PlannedFile[] =>
    StatsImportPlanner.plan(entries, state, CONTEXT, NOW, ids);

describe('StatsImportPlanner (N5–N9)', () => {
    afterAll(() => {
        expect(samplesFingerprint()).toEqual(BEFORE);
    });

    it('counts every row of a first import as new and matches songs and posts', () => {
        const [songs, instagram] = plan([entry(SAMPLE.songs28), entry(SAMPLE.instagram)]);
        expect(songs?.counts).toEqual({ rows: 5, new: 5, updated: 0, unchanged: 0, unmatched: 2, notVideo: 0 });
        expect(songs?.statImport?.rows().map((row) => [row.toState().label, row.toState().songId, row.match()])).toEqual([
            ['Rouge Néon', 'Rouge Néon', 'auto'],
            ['Les Heures Creuses', 'Les Heures Creuses', 'auto'],
            ['Sans Filet', 'Sans Filet', 'auto'],
            ['Cendres, encore', null, 'none'],
            ['Quai "Nord"', null, 'none'],
        ]);
        expect(instagram?.counts).toMatchObject({ rows: 7, new: 7, notVideo: 1 });
        const rows = instagram?.statImport?.rows().map((row) => row.toState()) ?? [];
        expect(rows[0]).toMatchObject({ postKey: 'r:2026-07-08', songId: 'Rouge Néon', match: 'auto' });
        expect(rows[3]).toMatchObject({ postKey: null, songId: 'Sans Filet', match: 'auto' });
        expect(rows[5]).toMatchObject({ match: 'not_video', postKey: null, songId: null });
        expect(rows[6]).toMatchObject({ postKey: 'r:2026-07-12', songId: 'Sans Filet', match: 'auto' });
        expect(instagram?.postedNotTicked).toBe(1);
    });

    it('reports a file already imported (same SHA-256) and writes nothing for it, even twice in one batch', () => {
        const first = entry(SAMPLE.instagram);
        const earlier = Instant.of('2026-09-30T10:00:00.000Z');
        const [again] = plan([first], { ...EMPTY, imported: new Map([[first.sha256, earlier]]) });
        expect([again?.alreadyImportedOn, again?.statImport]).toEqual([earlier, null]);
        const [, twice] = plan([first, first]);
        expect([twice?.alreadyImportedOn?.toString(), twice?.statImport]).toEqual([NOW.toString(), null]);
    });

    it('counts updated and unchanged rows against the current snapshots, and never adds two files', () => {
        const english = plan([entry(SAMPLE.instagram)]);
        const french = plan([entry(SAMPLE.instagramFr, { sha256: 'f'.repeat(64) })], {
            ...EMPTY,
            snapshots: snapshotsOf(english, Instant.of('2026-09-30T10:00:00.000Z')),
        });
        expect(french[0]?.counts).toMatchObject({ rows: 4, new: 0, updated: 4, unchanged: 0 });
        const older = plan([entry(SAMPLE.instagramFr, { sha256: 'e'.repeat(64), asOf: Day.of('2026-09-01') })], {
            ...EMPTY,
            snapshots: snapshotsOf(english),
        });
        expect(older[0]?.counts).toMatchObject({ new: 0, updated: 0, unchanged: 4 });
    });

    it('keeps the post an earlier import matched for the same key, through the FR and EN files', () => {
        const [english, french] = plan([entry(SAMPLE.instagram), entry(SAMPLE.instagramFr, { sha256: 'f'.repeat(64) })]);
        expect(french?.statImport?.rows()[0]?.toState().postKey).toBe(english?.statImport?.rows()[0]?.toState().postKey);
        expect(french?.statImport?.rows()[0]?.toState().postKey).toBe('r:2026-07-08');
    });

    it('applies remembered matches: a song, a post, ignore', () => {
        const at = NOW;
        const aliases: StatAlias[] = [
            {
                source: 'spotify',
                externalKey: 'cendres, encore|2026-07-10',
                target: { type: 'song', songId: 'Sans Filet' as Id<'Song'> },
                createdAt: at,
            },
            { source: 'spotify', externalKey: 'quai "nord"|2025-11-21', target: { type: 'ignore' }, createdAt: at },
            { source: 'instagram', externalKey: '18000000000000007', target: { type: 'post', key: 'r:2026-07-12' }, createdAt: at },
            { source: 'instagram', externalKey: '18000000000000001', target: { type: 'ignore' }, createdAt: at },
        ];
        const [songs, instagram] = plan([entry(SAMPLE.songs28), entry(SAMPLE.instagram)], { ...EMPTY, aliases });
        expect(songs?.statImport?.rows().map((row) => row.match())).toEqual(['auto', 'auto', 'auto', 'alias', 'ignored']);
        expect(songs?.statImport?.rows()[3]?.toState().songId).toBe('Sans Filet');
        expect(instagram?.statImport?.rows()[0]?.toState()).toMatchObject({ match: 'ignored', postKey: null, songId: null });
        expect(instagram?.statImport?.rows()[6]?.toState()).toMatchObject({
            match: 'alias',
            postKey: 'r:2026-07-12',
            songId: 'Sans Filet',
        });
        expect(instagram?.postedNotTicked).toBe(1);
    });

    it('stores all-time zeros as unknown and keys a song timeline by its song', () => {
        const [all, timeline] = plan([entry(SAMPLE.songsAll), entry(SAMPLE.timeline, { songId: 'Sans Filet' as Id<'Song'> })]);
        expect(all?.statImport?.rows()[0]?.toState().metrics.toRecord()).toEqual({ saves: null, streams: 4476, listeners: null });
        expect(all?.statImport?.toState().period).toBe('all');
        expect(timeline?.statImport?.rows()[0]?.toState()).toMatchObject({
            externalKey: 'song:Sans Filet',
            songId: 'Sans Filet',
            match: 'manual',
        });
        expect(timeline?.statImport?.toState().songId).toBe('Sans Filet');
    });

    it('writes nothing for a song timeline without a song', () => {
        const [timeline] = plan([entry(SAMPLE.timeline)]);
        expect([timeline?.statImport, timeline?.counts.new]).toEqual([null, 84]);
    });
});
