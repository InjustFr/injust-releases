import { describe, expect, it } from 'vitest';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import type { Id } from '../../../../src/main/Domain/Shared/Id';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { PostMatcher, type PostRow } from '../../../../src/main/Domain/Stats/PostMatcher';
import { SongMatcher } from '../../../../src/main/Domain/Stats/SongMatcher';
import type { MatchPost, MatchSong, StatMatchContext } from '../../../../src/main/Domain/Stats/StatMatchContext';
import { TitleKey } from '../../../../src/main/Domain/Stats/TitleKey';

const id = (name: string): Id<'Song'> => name as Id<'Song'>;
const day = (iso: string): Day => Day.of(iso);

const song = (name: string, releaseDays: string[] = [], shelved = false): MatchSong => ({
    id: id(name),
    title: name,
    versionLabel: null,
    shelved,
    releaseDays: releaseDays.map(day),
});

let order = 0;
const post = (key: string, iso: string, songId: string | null, status: WorkStatus = WorkStatus.Done): MatchPost => {
    order += 1;
    return { key, day: day(iso), songId: songId === null ? null : id(songId), status, order };
};

const row = (externalKey: string, iso: string, label: string | null, publishedAt: string | null = null, position = 0): PostRow => ({
    externalKey,
    day: day(iso),
    publishedAt,
    label,
    order: position,
});

const context = (songs: MatchSong[], posts: MatchPost[], today = '2026-10-01'): StatMatchContext => ({
    today: day(today),
    songs,
    posts,
    platforms: ['instagram', 'tiktok', 'youtube_shorts'],
});

const targets = (
    rows: PostRow[],
    ctx: StatMatchContext,
    claimed = new Map<string, string>(),
    previous = new Map<string, string>(),
): string[] =>
    PostMatcher.match(rows, ctx, true, claimed, previous).map((target) =>
        target.type === 'post' ? target.post.key : target.type === 'song' ? `song:${target.songId}` : 'none',
    );

describe('TitleKey (N6)', () => {
    it('normalises case, accents, quotes, dashes, ampersands and spaces', () => {
        expect(TitleKey.key('  Life’s  So – Fucked & Up ')).toBe("life's so - fucked and up");
        expect(TitleKey.key('Rouge NÉON')).toBe('rouge neon');
        expect(TitleKey.key('“Nord”')).toBe('"nord"');
    });

    it('drops one trailing version suffix for the loose key', () => {
        expect(TitleKey.looseKey('Magic - Original Mix')).toBe('magic');
        expect(TitleKey.looseKey('Magic (feat. X)')).toBe('magic');
        expect(TitleKey.looseKey('Magic [Live]')).toBe('magic');
        expect(TitleKey.looseKey('(Intro)')).toBe('(intro)');
    });

    it('finds a title in a caption as whole words only', () => {
        expect(TitleKey.names('OUT NOW — Les Heures Creuses (EP) 🎧', 'Les Heures Creuses')).toBe(true);
        expect(TitleKey.names('Sans Filet : l’histoire du morceau', 'Sans Filet')).toBe(true);
        expect(TitleKey.names('Helpless', 'Help')).toBe(false);
        expect(TitleKey.names('She Needs Help', 'Help')).toBe(true);
    });
});

describe('SongMatcher (N6)', () => {
    const songs = [
        song('Rouge Néon', ['2026-05-15']),
        song('Sans Filet', ['2026-07-10']),
        song('Twin', ['2026-01-02']),
        { ...song('Twin', ['2026-03-06']), id: id('Twin 2') },
        song('Magic', ['2025-05-02']),
        song('Shelved', [], true),
    ];

    it('matches the one song with the same normalised title, never a shelved one', () => {
        expect(SongMatcher.match({ title: 'ROUGE NEON', releaseDate: null }, songs)).toEqual({ songId: 'Rouge Néon', suggestions: [] });
        expect(SongMatcher.match({ title: 'Shelved', releaseDate: null }, songs).songId).toBeNull();
    });

    it('breaks a tie between same titles with the release date, else suggests them', () => {
        expect(SongMatcher.match({ title: 'Twin', releaseDate: day('2026-03-06') }, songs).songId).toBe('Twin 2');
        expect(SongMatcher.match({ title: 'Twin', releaseDate: day('2026-04-03') }, songs)).toEqual({
            songId: null,
            suggestions: ['Twin', 'Twin 2'],
        });
    });

    it('matches a loose title only when the release date agrees', () => {
        expect(SongMatcher.match({ title: 'Magic - Original Mix', releaseDate: day('2025-05-02') }, songs).songId).toBe('Magic');
        expect(SongMatcher.match({ title: 'Magic - Original Mix', releaseDate: day('2025-06-06') }, songs)).toEqual({
            songId: null,
            suggestions: ['Magic'],
        });
        expect(SongMatcher.match({ title: 'Unknown', releaseDate: day('2026-07-10') }, songs).suggestions).toEqual(['Sans Filet']);
    });

    it('also tries a song with its version, and prefers the song without one for a row with no suffix (U3)', () => {
        const versions = [
            song('Spell', ['2026-02-06']),
            { ...song('Spell', ['2026-02-06']), id: id('Spell radio'), versionLabel: 'Radio Edit' },
            { ...song('Tide', ['2026-03-06']), id: id('Tide live'), versionLabel: 'Live' },
        ];
        expect(SongMatcher.match({ title: 'Spell', releaseDate: day('2026-02-06') }, versions).songId).toBe('Spell');
        expect(SongMatcher.match({ title: 'Spell - Radio Edit', releaseDate: day('2026-02-06') }, versions).songId).toBe('Spell radio');
        expect(SongMatcher.match({ title: 'Spell (Radio Edit)', releaseDate: null }, versions).songId).toBe('Spell radio');
        expect(SongMatcher.match({ title: 'Tide – Live', releaseDate: null }, versions).songId).toBe('Tide live');
        expect(SongMatcher.match({ title: 'Spell - Acoustic', releaseDate: day('2026-05-01') }, versions)).toEqual({
            songId: null,
            suggestions: ['Spell', 'Spell radio'],
        });
    });
});

describe('PostMatcher (N7)', () => {
    const songs = [song('Les Heures Creuses'), song('Sans Filet'), song('Cendres, encore'), song('Rouge Néon')];

    it('matches the same day before one day either side, and filters by the song the caption names', () => {
        const ctx = context(songs, [
            post('a', '2026-07-09', 'Rouge Néon'),
            post('b', '2026-07-08', 'Les Heures Creuses'),
            post('c', '2026-07-10', 'Rouge Néon'),
        ]);
        expect(targets([row('1', '2026-07-09', 'Rouge Néon dehors')], ctx)).toEqual(['a']);
        expect(targets([row('1', '2026-07-09', 'Les Heures Creuses demain')], ctx)).toEqual(['b']);
    });

    it('pairs the release-day posts with the rows of that day in publish-time order', () => {
        const ctx = context(songs, [
            post('w:m', '2026-07-10', 'Les Heures Creuses'),
            post('w:d', '2026-07-10', 'Les Heures Creuses'),
            post('w:e', '2026-07-10', 'Les Heures Creuses'),
        ]);
        expect(
            targets(
                [
                    row('3', '2026-07-10', 'third', '2026-07-10 20:45', 0),
                    row('1', '2026-07-10', 'first', '2026-07-10 09:05', 1),
                    row('2', '2026-07-10', 'second', '2026-07-10 13:10', 2),
                ],
                ctx,
            ),
        ).toEqual(['w:e', 'w:m', 'w:d']);
    });

    it('pairs rows without a time in file order only when the counts are equal', () => {
        const posts = [post('m', '2026-07-10', 'Les Heures Creuses'), post('e', '2026-07-10', 'Les Heures Creuses')];
        expect(
            targets([row('1', '2026-07-10', 'a', '2026-07-10', 0), row('2', '2026-07-10', 'b', '2026-07-10', 1)], context(songs, posts)),
        ).toEqual(['m', 'e']);
        expect(targets([row('1', '2026-07-10', 'x', '2026-07-10', 0)], context(songs, posts))).toEqual(['none']);
    });

    it('takes at most one row per post, keeps an earlier claim, and matches a named song when no post is left', () => {
        const ctx = context(songs, [post('p', '2026-07-10', 'Sans Filet')]);
        expect(targets([row('1', '2026-07-10', 'Sans Filet live'), row('2', '2026-07-10', 'Sans Filet again', null, 1)], ctx)).toEqual([
            'p',
            'song:Sans Filet',
        ]);
        expect(targets([row('1', '2026-07-10', 'Sans Filet')], ctx, new Map([['p', 'other']]))).toEqual(['song:Sans Filet']);
        expect(targets([row('1', '2026-07-10', 'Sans Filet')], ctx, new Map([['p', '1']]))).toEqual(['p']);
    });

    it('skips skipped posts and open posts from today on, but takes an open post of a past day', () => {
        const ctx = context(songs, [
            post('skipped', '2026-07-10', 'Sans Filet', WorkStatus.Skipped),
            post('later', '2026-10-01', 'Sans Filet', WorkStatus.Todo),
        ]);
        expect(targets([row('1', '2026-07-10', 'Sans Filet'), row('2', '2026-10-01', 'x')], ctx)).toEqual(['song:Sans Filet', 'none']);
        const past = context(songs, [post('todo', '2026-07-10', 'Sans Filet', WorkStatus.Todo)]);
        expect(targets([row('1', '2026-07-11', 'clip')], past)).toEqual(['todo']);
    });

    it('keeps the post a row matched before when it is still free', () => {
        const ctx = context(songs, [post('x', '2026-07-10', 'Sans Filet'), post('y', '2026-07-10', 'Sans Filet')]);
        expect(targets([row('1', '2026-07-10', null)], ctx, new Map(), new Map([['1', 'y']]))).toEqual(['y']);
    });

    it('matches nothing on a platform the settings leave out, except the song a caption names', () => {
        const ctx = context(songs, [post('p', '2026-07-10', 'Sans Filet')]);
        expect(PostMatcher.match([row('1', '2026-07-10', 'Sans Filet')], ctx, false, new Map(), new Map())).toEqual([
            { type: 'song', songId: 'Sans Filet' },
        ]);
    });
});
