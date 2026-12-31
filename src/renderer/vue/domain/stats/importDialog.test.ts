import { describe, expect, it } from 'vitest';
import type { StatsImportPreviewFileView } from '../../../../contract/views';
import { fileKey, importRequests, initialChoices, isImportable, missingSong, westernCount } from './importDialog';

const file = (over: Partial<StatsImportPreviewFileView> = {}): StatsImportPreviewFileView => ({
    path: '/stats/songs.csv',
    entry: null,
    name: 'songs.csv',
    format: 's4a_songs',
    refusal: null,
    encodingNote: null,
    dayFirst: false,
    unreadableValues: 0,
    asOf: '2027-10-22',
    period: '28day',
    needsSong: false,
    songGuess: null,
    counts: { rows: 5, new: 5, updated: 0, unchanged: 0, unmatched: 0, notVideo: 0 },
    alreadyImportedOn: null,
    setAside: false,
    ...over,
});

describe('the stats import dialog', () => {
    it('imports only the files that are known, readable and new', () => {
        expect(isImportable(file())).toBe(true);
        expect(isImportable(file({ format: null }))).toBe(false);
        expect(isImportable(file({ refusal: { type: 'stats.unknown_file', params: {}, violations: [] } }))).toBe(false);
        expect(isImportable(file({ alreadyImportedOn: '2027-10-20T08:00:00.000Z' }))).toBe(false);
    });

    it('sends the as-of day and period Louis chose, and the song only for a song timeline', () => {
        const songs = file();
        const timeline = file({ path: '/stats/t.csv', format: 's4a_song_timeline', period: null, needsSong: true, songGuess: 'snh' });
        const refused = file({ path: '/stats/x.xlsx', format: null });
        const files = [songs, timeline, refused];
        const choices = initialChoices(files);
        expect(choices.size).toBe(2);
        choices.set(fileKey(songs), { asOf: '2027-10-21', period: '7day', songId: 'ignored' });
        expect(importRequests(files, choices)).toEqual([
            { path: '/stats/songs.csv', entry: null, asOf: '2027-10-21', period: '7day', songId: null },
            { path: '/stats/t.csv', entry: null, asOf: '2027-10-22', period: null, songId: 'snh' },
        ]);
        expect(missingSong(files, choices)).toBe(false);
        choices.set(fileKey(timeline), { asOf: '2027-10-22', period: null, songId: null });
        expect(missingSong(files, choices)).toBe(true);
    });

    it('tells zip entries of one file apart', () => {
        expect(fileKey({ path: '/a.zip', entry: 'Content.csv' })).not.toBe(fileKey({ path: '/a.zip', entry: 'Overview.csv' }));
    });

    it('counts the files read as Western text', () => {
        expect(westernCount([file({ encodingNote: 'western' }), file()])).toBe(1);
    });
});
