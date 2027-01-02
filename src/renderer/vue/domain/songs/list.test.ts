import { describe, expect, it } from 'vitest';
import type { NeededByView } from '../../../../contract/views';
import { releaseRef, songSummary } from '../../testing/fixtures';
import {
    defaultOrder,
    filterSongs,
    matchesQuery,
    nextSort,
    parseFilter,
    parseSort,
    songCounts,
    songNow,
    songOn,
    sortParam,
    sortSongs,
} from './list';
import { parseCloseness, parseTake } from './opinions';

const needed = (day: string, overdue = false): NeededByView => ({ stage: 'mixing', day, release: releaseRef(), overdue });

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

const library = [
    songSummary({ id: 'snh', title: 'She Needs Help', state: 'in_progress', progress: 88, neededBy: needed('2027-07-09') }),
    songSummary({ id: 'nge', title: 'Never Good Enough', state: 'in_progress', progress: 73, neededBy: needed('2027-07-09') }),
    songSummary({ id: 'early', title: 'Song 4', state: 'in_progress', progress: 50, neededBy: needed('2027-06-25', true) }),
    songSummary({ id: 'free', title: 'Song 5', state: 'in_progress', progress: 95, neededBy: null }),
    songSummary({ id: 'dark', title: 'Dark Anger', state: 'idea', progress: 3, createdAt: '2026-03-01T10:00:00.000Z' }),
    songSummary({ id: 'red', title: 'Red Flames', state: 'idea', progress: 3, createdAt: '2026-05-01T10:00:00.000Z' }),
    songSummary({ id: 'lsfu', title: 'Life’s So Fucked Up', state: 'finished', progress: 100, createdAt: '2026-01-01T10:00:00.000Z' }),
    songSummary({ id: 'break', title: 'Break Me', state: 'finished', progress: 100, createdAt: '2025-01-01T10:00:00.000Z' }),
    songSummary({ id: 'old', title: 'Hollow', state: 'shelved', progress: 20 }),
];

describe('songs list', () => {
    it('counts each state, and All leaves shelved songs out', () => {
        expect(songCounts(library)).toEqual({ all: 8, idea: 2, in_progress: 4, finished: 2, shelved: 1 });
    });

    it('reads the filter from the query, falling back to All', () => {
        expect(parseFilter('idea')).toBe('idea');
        expect(parseFilter('shelved')).toBe('shelved');
        expect(parseFilter('everything')).toBe('all');
        expect(parseFilter(['idea'])).toBe('all');
    });

    it('filters by state and by title, ignoring case, accents and the apostrophe style', () => {
        expect(filterSongs(library, 'all', '').map((song) => song.id)).not.toContain('old');
        expect(filterSongs(library, 'shelved', '').map((song) => song.id)).toEqual(['old']);
        expect(filterSongs(library, 'all', 'life’s').map((song) => song.id)).toEqual(['lsfu']);
        expect(filterSongs(library, 'all', "LIFE'S").map((song) => song.id)).toEqual(['lsfu']);
        expect(matchesQuery('Été indien', 'ete')).toBe(true);
        expect(matchesQuery('Dark Anger', 'dark angr')).toBe(false);
        expect(matchesQuery('Dark Anger', '  ')).toBe(true);
    });

    it('filters ideas by take and closeness, and ignores both under other states', () => {
        const ideas = [
            songSummary({ id: 'liked', state: 'idea', take: 'like', closeness: 'rough' }),
            songSummary({ id: 'close', state: 'idea', take: 'like', closeness: 'nearly_there' }),
            songSummary({ id: 'unjudged', state: 'idea' }),
        ];
        const ids = (take: unknown, close: unknown) =>
            filterSongs(ideas, 'idea', '', { take: parseTake(take), close: parseCloseness(close) }).map((song) => song.id);
        expect(ids('like', undefined)).toEqual(['liked', 'close']);
        expect(ids('like', 'nearly_there')).toEqual(['close']);
        expect(ids('none', undefined)).toEqual(['unjudged']);
        expect(ids('love', ['rough'])).toEqual(['liked', 'close', 'unjudged']);
        expect(filterSongs(ideas, 'all', '', { take: 'dislike', close: null })).toHaveLength(3);
    });

    it('orders in-progress songs by needed-by day then progress, then ideas and finished songs newest first', () => {
        expect(defaultOrder(library).map((song) => song.id)).toEqual([
            'early',
            'snh',
            'nge',
            'free',
            'red',
            'dark',
            'lsfu',
            'break',
            'old',
        ]);
    });

    it('sorts by the views of one platform, highest first, every other idea in the default order', () => {
        const idea = (id: string, createdAt: string, youtube: number | null, instagram = 5000) =>
            songSummary({
                id,
                state: 'idea',
                createdAt,
                videoViews: [
                    { source: 'instagram', views: instagram },
                    ...(youtube === null ? [] : [{ source: 'youtube_shorts' as const, views: youtube }]),
                ],
            });
        const ideas = [
            idea('low', '2026-04-01', 200),
            idea('other', '2026-05-01', null, 9000),
            idea('high', '2026-01-01', 1000),
            idea('tie', '2026-03-01', 200),
            songSummary({ id: 'none', state: 'idea', createdAt: '2026-06-01' }),
        ];
        const sort = { column: 'views', source: 'youtube_shorts' } as const;
        expect(sortSongs(ideas, sort, collator).map((song) => song.id)).toEqual(['high', 'low', 'tie', 'none', 'other']);
        expect(parseSort(sortParam(sort))).toEqual(sort);
        expect([parseSort('views.spotify'), parseSort('views')]).toEqual([null, null]);
        expect(nextSort(sort, 'title')).toEqual({ column: 'title', direction: 'ascending' });
    });

    it('sorts by a column in either direction, keeping songs without a needed-by day last', () => {
        expect(sortSongs(library, { column: 'title', direction: 'ascending' }, collator).map((song) => song.title)[0]).toBe('Break Me');
        expect(
            sortSongs(library, { column: 'progress', direction: 'descending' }, collator)
                .map((song) => song.id)
                .slice(0, 3),
        ).toEqual(['lsfu', 'break', 'free']);
        const byDay = sortSongs(library, { column: 'neededBy', direction: 'descending' }, collator).map((song) => song.id);
        expect(byDay.slice(0, 3)).toEqual(['snh', 'nge', 'early']);
        expect(byDay.at(-1)).toBe('old');
        expect(sortSongs(library, null, collator)).toEqual(defaultOrder(library));
    });

    it('cycles a heading through its first direction, the other one and back to the default order', () => {
        expect(nextSort(null, 'title')).toEqual({ column: 'title', direction: 'ascending' });
        expect(nextSort({ column: 'title', direction: 'ascending' }, 'title')).toEqual({ column: 'title', direction: 'descending' });
        expect(nextSort({ column: 'title', direction: 'descending' }, 'title')).toBeNull();
        expect(nextSort({ column: 'title', direction: 'ascending' }, 'progress')).toEqual({ column: 'progress', direction: 'descending' });
        expect(parseSort(sortParam({ column: 'neededBy', direction: 'ascending' }))).toEqual({
            column: 'neededBy',
            direction: 'ascending',
        });
        expect(parseSort('size.ascending')).toBeNull();
        expect(sortParam(null)).toBeUndefined();
    });

    it('says where a song is now', () => {
        expect(songNow(songSummary())).toEqual({ kind: 'stage', key: 'mixing', title: null });
        expect(songNow(songSummary({ state: 'finished', hasFinalMaster: true, currentStage: null }))).toEqual({ kind: 'finishedFinal' });
        expect(songNow(songSummary({ state: 'finished', hasFinalMaster: false, currentStage: null }))).toEqual({ kind: 'finishedNoFinal' });
        expect(songNow(songSummary({ state: 'shelved' }))).toEqual({ kind: 'shelved' });
        expect(songNow(songSummary({ state: 'idea', currentStage: null }))).toEqual({ kind: 'none' });
    });

    it('separates the releases a song is on from its singles', () => {
        const ep = releaseRef();
        const single = releaseRef({ id: 'lsfu', title: 'Life’s So Fucked Up', type: 'single' });
        expect(songOn([ep, single])).toEqual({ releases: [ep], singles: [single] });
        expect(songOn([])).toEqual({ releases: [], singles: [] });
    });
});
