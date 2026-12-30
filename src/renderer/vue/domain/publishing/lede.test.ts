import { describe, expect, it } from 'vitest';
import { promotedSong, publishingView } from '../../testing/fixtures';
import { cadencePart, rotationPart } from './lede';

describe('Publishing lede', () => {
    it('says the rhythm, the first platform and the others (A5)', () => {
        expect(cadencePart(publishingView().settings)).toEqual({
            key: 'publishing.lede.cadence',
            n: 2,
            first: 'instagram',
            others: ['tiktok', 'youtube_shorts'],
        });
        expect(cadencePart({ ...publishingView().settings, everyDays: 1, platforms: ['tiktok'] })).toEqual({
            key: 'publishing.lede.cadenceOne',
            n: 1,
            first: 'tiktok',
        });
    });

    it('names the songs in rotation and the next song to join', () => {
        const dm = promotedSong({ song: { id: 'dm', title: 'Darkest Memories' }, state: 'active', since: '2027-06-07' });
        const lsfu = promotedSong({ song: { id: 'l', title: 'Life’s So Fucked Up' }, state: 'waiting', joinsOn: '2027-07-09' });
        const ep = promotedSong({ song: { id: 's', title: 'She Needs Help' }, state: 'waiting', joinsOn: '2027-08-20' });
        expect(rotationPart(publishingView({ songs: [dm] }))).toEqual({ key: 'publishing.lede.rotation', songs: ['Darkest Memories'] });
        expect(rotationPart(publishingView({ songs: [dm, ep, lsfu] }))).toEqual({
            key: 'publishing.lede.rotationJoins',
            songs: ['Darkest Memories'],
            song: 'Life’s So Fucked Up',
            day: '2027-07-09',
        });
        expect(rotationPart(publishingView({ songs: [ep, lsfu] }))).toEqual({
            key: 'publishing.lede.waiting',
            song: 'Life’s So Fucked Up',
            day: '2027-07-09',
        });
    });

    it('says no song is in rotation yet, or now once one has stopped', () => {
        expect(rotationPart(publishingView())).toEqual({ key: 'publishing.lede.none' });
        expect(rotationPart(publishingView({ stopped: [promotedSong({ state: 'stopped', stoppedOn: '2027-06-20' })] }))).toEqual({
            key: 'publishing.lede.noneNow',
        });
    });
});
