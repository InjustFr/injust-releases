import { describe, expect, it } from 'vitest';
import { postView, promotedSong, releaseRef } from '../../testing/fixtures';
import { rotationAction, rotationLines, rotationRows } from './rotation';

describe('rotation rows', () => {
    const ep = releaseRef();

    it('says the phase, since when, until when and the next post of an active song', () => {
        expect(
            rotationLines(
                promotedSong({ state: 'active', phase: 'catalogue', since: '2027-06-07', stopsOn: '2027-08-16', nextPost: postView() }),
            ),
        ).toEqual([
            { key: 'publishing.rotation.active', phase: 'catalogue', day: '2027-06-07' },
            { key: 'publishing.rotation.until', day: '2027-08-16' },
            { key: 'publishing.rotation.next', day: '2027-07-01', kind: 'guitar_playthrough' },
        ]);
    });

    it('says how a waiting song joins, a stopped song comes back and a recent release stays out', () => {
        const own = releaseRef({ id: 'l', title: 'Life’s So Fucked Up', type: 'single' });
        expect(
            rotationLines(
                promotedSong({ song: { id: 'l', title: 'Life’s So Fucked Up' }, state: 'waiting', joinsOn: '2027-07-09', joinsWith: own }),
            ),
        ).toEqual([{ key: 'publishing.rotation.waitingOwn', day: '2027-07-09' }]);
        expect(rotationLines(promotedSong({ state: 'waiting', joinsOn: '2027-08-20', joinsWith: ep }))[0]?.key).toBe(
            'publishing.rotation.waitingCampaign',
        );
        expect(rotationLines(promotedSong({ state: 'waiting', joinsOn: '2027-07-05' }))[0]?.key).toBe('publishing.rotation.waitingManual');
        expect(rotationLines(promotedSong({ state: 'stopped', stoppedOn: '2027-08-16', backOn: '2027-08-20', backWith: ep }))).toEqual([
            { key: 'publishing.rotation.stopped', day: '2027-08-16' },
            { key: 'publishing.rotation.backOn', day: '2027-08-20', release: 'Untitled EP' },
        ]);
        expect(rotationLines(promotedSong({ outSince: '2027-06-18' }))).toEqual([
            { key: 'publishing.rotation.recentOut', day: '2027-06-18' },
        ]);
    });

    it('offers stop to active songs, promote again to stopped ones and promote now otherwise', () => {
        expect(rotationAction(promotedSong({ state: 'active' }))).toBe('stop');
        expect(rotationAction(promotedSong({ state: 'stopped' }))).toBe('promote-again');
        expect(rotationAction(promotedSong({ state: 'waiting' }))).toBe('promote-now');
        expect(rotationAction(promotedSong({ outSince: '2027-06-18' }))).toBe('promote-now');
    });

    it('folds the songs that join together with one release until shown', () => {
        const song = (id: string) => promotedSong({ song: { id, title: id }, state: 'waiting', joinsOn: '2027-08-20', joinsWith: ep });
        const active = promotedSong({ song: { id: 'dm', title: 'Darkest Memories' }, state: 'active', since: '2027-06-07' });
        const rows = rotationRows([active, song('a'), song('b'), song('c')], new Set());
        expect(rows.map((row) => row.type)).toEqual(['song', 'group']);
        expect(rows[1]?.type === 'group' ? rows[1].songs.length : 0).toBe(3);
        expect(rotationRows([active, song('a'), song('b')], new Set(['ep:2027-08-20'])).map((row) => row.type)).toEqual([
            'song',
            'song',
            'song',
        ]);
        expect(rotationRows([song('a')], new Set()).map((row) => row.type)).toEqual(['song']);
    });
});
