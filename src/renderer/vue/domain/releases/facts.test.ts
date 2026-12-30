import { describe, expect, it } from 'vitest';
import type { TrackView, WarningView } from '../../../../contract/views';
import { fileLink, releaseRef, songSummary } from '../../testing/fixtures';
import { artworkState, fitLine, folderOf, gapBefore, mastersCount, tracksLeftForSingles, type FitSource } from './facts';

const track = (position: number, durationSeconds: number | null, over: Partial<TrackView> = {}): TrackView => ({
    position,
    song: songSummary({ id: `song-${String(position)}`, durationSeconds }),
    single: null,
    finalMaster: null,
    ...over,
});

const source = (tracks: TrackView[], over: Partial<FitSource> = {}): FitSource => {
    const durations = tracks.map((entry) => entry.song.durationSeconds);
    const known = durations.every((value) => value !== null);
    return {
        type: 'ep',
        tracks,
        durationsKnown: known,
        durationSeconds: known ? tracks.reduce((sum, entry) => sum + (entry.song.durationSeconds ?? 0), 0) : null,
        warnings: [],
        ...over,
    };
};

describe('fitLine', () => {
    it('says the release fits its type with its count and minutes', () => {
        const tracks = [track(1, 252), track(2, 250), track(3, 260), track(4, 240), track(5, 262)];
        expect(fitLine(source(tracks))).toEqual({ kind: 'fits', type: 'ep', count: 5, minutes: 21 });
    });

    it('counts the tracks without a duration (W3)', () => {
        const tracks = [track(1, 252), track(2, null), track(3, null), track(4, null), track(5, null)];
        expect(fitLine(source(tracks))).toEqual({ kind: 'unknown', count: 5, missing: 4 });
    });

    it('shows the W2 sentence instead when the type does not match', () => {
        const warning: WarningView = { code: 'type_mismatch', severity: 'warning', params: { expected: 'album', count: 8, minutes: 33 } };
        expect(fitLine(source([track(1, 252)], { warnings: [warning] }))).toEqual({ kind: 'mismatch', warning });
    });

    it('says nothing about an empty tracklist (W4 does)', () => {
        expect(fitLine(source([]))).toBeNull();
    });
});

describe('release facts', () => {
    it('counts the tracks whose song has a final master', () => {
        const tracks = [track(1, 252, { song: songSummary({ hasFinalMaster: true }) }), track(2, null), track(3, null)];
        expect(mastersCount({ tracks })).toEqual({ final: 1, total: 3 });
    });

    it('measures a single’s gap to its parent in weeks when it is whole, otherwise in days', () => {
        expect(gapBefore('2027-07-30', '2027-09-17')).toEqual({ kind: 'weeks', count: 7 });
        expect(gapBefore('2027-07-28', '2027-09-17')).toEqual({ kind: 'days', count: 51 });
        expect(gapBefore('2027-09-17', '2027-09-17')).toBeNull();
        expect(gapBefore(null, '2027-09-17')).toBeNull();
        expect(gapBefore('2027-07-30', null)).toBeNull();
    });

    it('finds the release folder, preferring one that is still on disk', () => {
        const lost = fileLink({ id: 'lost', kind: 'folder', fileType: 'folder', missing: true });
        const found = fileLink({ id: 'found', kind: 'folder', fileType: 'folder' });
        expect(folderOf([lost, found])?.id).toBe('found');
        expect(folderOf([lost])?.id).toBe('lost');
        expect(folderOf([fileLink()])).toBeNull();
    });

    it('offers to mark only the tracks of an EP or album that no single carries', () => {
        const tracks = [track(1, null, { single: releaseRef({ id: 'single', type: 'single' }) }), track(2, null), track(3, null)];
        expect(tracksLeftForSingles({ type: 'ep', tracks })).toBe(2);
        expect(tracksLeftForSingles({ type: 'single', tracks })).toBe(0);
    });
});

describe('artworkState', () => {
    const artwork = (over: Parameters<typeof fileLink>[0]) =>
        fileLink({
            kind: 'artwork',
            fileType: 'image',
            playable: false,
            previewable: true,
            target: { type: 'release', id: 'ep' },
            ...over,
        });

    it('shows the cover when one is chosen', () => {
        const cover = artwork({ id: 'cover' });
        expect(artworkState({ coverLinkId: 'cover', files: [cover] })).toEqual({ kind: 'art', cover, linkId: 'cover' });
    });

    it('says the artwork moved when an artwork link is missing on disk', () => {
        const moved = artwork({ id: 'moved', missing: true });
        expect(artworkState({ coverLinkId: null, files: [moved] })).toEqual({ kind: 'missing', link: moved });
    });

    it('explains that an image the app cannot show needs a PNG or JPG export', () => {
        const xcf = artwork({ id: 'xcf', name: 'cover v4.xcf', fileType: 'image_other', previewable: false });
        expect(artworkState({ coverLinkId: null, files: [xcf] })).toEqual({ kind: 'unsupported', link: xcf });
    });

    it('is an empty proof frame otherwise', () => {
        expect(artworkState({ coverLinkId: null, files: [] })).toEqual({ kind: 'none' });
    });
});
