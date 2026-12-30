import { describe, expect, it } from 'vitest';
import { releaseRef } from '../../testing/fixtures';
import { releaseLede, type LedeSource } from './lede';

const ep: LedeSource = { type: 'ep', trackCount: 5, parent: null, daysToGo: 78, releaseOn: '2027-09-17', lateCount: 1 };

describe('release lede', () => {
    it('joins the type, the date and the late steps', () => {
        expect(releaseLede(ep)).toEqual([
            { key: 'release.lede.collection', type: 'ep', count: 5 },
            { key: 'release.lede.outOn', day: '2027-09-17', count: 78 },
            { key: 'release.lede.late', count: 1 },
        ]);
    });

    it('says when there is no date yet, after the type of an EP, an album or a single of one', () => {
        expect(releaseLede({ ...ep, daysToGo: null, releaseOn: null, lateCount: 0 })).toEqual([
            { key: 'release.lede.collectionAlone', type: 'ep', count: 5 },
            { key: 'release.lede.noDate' },
        ]);
        const single: LedeSource = { type: 'single', trackCount: 1, parent: releaseRef(), daysToGo: null, releaseOn: null, lateCount: 0 };
        expect(releaseLede(single)).toEqual([{ key: 'release.lede.singleOfAlone', parent: 'Untitled EP' }, { key: 'release.lede.noDate' }]);
        expect(releaseLede({ ...single, parent: null })).toEqual([{ key: 'release.lede.noDate' }]);
    });

    it('counts a single in weeks before its parent when the gap is whole weeks', () => {
        const parent = releaseRef({ releaseOn: '2027-09-17' });
        const single: LedeSource = { type: 'single', trackCount: 1, parent, daysToGo: 29, releaseOn: '2027-07-30', lateCount: 0 };
        expect(releaseLede(single)).toEqual([
            { key: 'release.lede.singleOf', parent: 'Untitled EP' },
            { key: 'release.lede.beforeParent', day: '2027-07-30', weeks: 7, parentType: 'ep' },
        ]);
        expect(releaseLede({ ...single, releaseOn: '2027-07-29', daysToGo: 28 })[1]).toEqual({
            key: 'release.lede.outOn',
            day: '2027-07-29',
            count: 28,
        });
        expect(releaseLede({ ...single, parent: null })[0]).toEqual({ key: 'release.lede.single' });
    });

    it('follows release day and the days after it', () => {
        expect(releaseLede({ ...ep, daysToGo: 1, lateCount: 0 })[1]).toEqual({ key: 'release.lede.tomorrow', day: '2027-09-17' });
        expect(releaseLede({ ...ep, daysToGo: 0, lateCount: 0 })[1]).toEqual({ key: 'release.lede.today' });
        expect(releaseLede({ ...ep, daysToGo: -12, lateCount: 0 })[1]).toEqual({
            key: 'release.lede.outFor',
            day: '2027-09-17',
            count: 12,
        });
        expect(releaseLede({ ...ep, daysToGo: -28, lateCount: 0 })[1]).toEqual({ key: 'release.lede.outSince', day: '2027-09-17' });
    });
});
