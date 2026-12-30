import { describe, expect, it } from 'vitest';
import { postView, promotedSong, releaseRef } from '../../testing/fixtures';
import { promotionFact } from './promotionFact';

describe('song promotion fact', () => {
    it('says since when an active song is in rotation, until when, and its next post', () => {
        const fact = promotionFact(
            promotedSong({ state: 'active', since: '2027-06-07', stopsOn: '2027-08-20', nextPost: postView() }),
            false,
        );
        expect(fact.lines.map((line) => line.key)).toEqual(['song.promotion.active', 'song.promotion.until', 'song.promotion.nextPost']);
        expect(fact.action).toBe('menu');
    });

    it('names the cover reveal a waiting song joins with, its own or its release’s', () => {
        const single = releaseRef({ id: 'lsfu', title: 'Life’s So Fucked Up', type: 'single' });
        const own = promotionFact(
            promotedSong({ song: { id: 's', title: 'Life’s So Fucked Up' }, state: 'waiting', joinsOn: '2027-07-09', joinsWith: single }),
            false,
        );
        expect(own.lines).toEqual([{ key: 'song.promotion.waitingOwn', day: '2027-07-09' }]);
        const ep = promotionFact(promotedSong({ state: 'waiting', joinsOn: '2027-08-20', joinsWith: releaseRef() }), false);
        expect(ep.lines).toEqual([{ key: 'song.promotion.waitingCampaign', day: '2027-08-20', release: 'Untitled EP' }]);
        expect(promotionFact(promotedSong({ state: 'waiting', joinsOn: '2027-07-05' }), false).lines[0]?.key).toBe(
            'song.promotion.waitingManual',
        );
        expect(ep.action).toBe('promote-now');
    });

    it('says when a stopped song stopped and when it comes back', () => {
        const fact = promotionFact(
            promotedSong({ state: 'stopped', stoppedOn: '2027-08-16', backOn: '2027-08-20', backWith: releaseRef() }),
            false,
        );
        expect(fact.lines.map((line) => line.key)).toEqual(['song.promotion.stopped', 'song.promotion.backOn']);
        expect(fact.action).toBe('promote-again');
    });

    it('offers to promote a song not in rotation, recently out or not, and disables it when shelved', () => {
        expect(promotionFact(promotedSong(), false)).toEqual({
            lines: [{ key: 'song.promotion.none' }],
            action: 'promote',
            disabled: false,
        });
        expect(promotionFact(promotedSong({ outSince: '2027-06-18' }), false).lines).toEqual([
            { key: 'song.promotion.recentOut', day: '2027-06-18' },
        ]);
        expect(promotionFact(promotedSong(), true).disabled).toBe(true);
    });
});
