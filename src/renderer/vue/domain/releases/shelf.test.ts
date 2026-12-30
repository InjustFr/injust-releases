import { describe, expect, it } from 'vitest';
import { releaseSummary } from '../../testing/fixtures';
import { comingOut, shelfCounts, shelfOrder, shelvesOf } from './shelf';

const undated = releaseSummary({ id: 'album', type: 'album', releaseOn: null, daysToGo: null });
const ep = releaseSummary({ id: 'ep', releaseOn: '2027-09-17' });
const later = releaseSummary({ id: 'later', type: 'album', releaseOn: '2028-03-03' });
const oldEp = releaseSummary({ id: 'old-ep', releaseOn: '2025-05-02', out: true });
const single = releaseSummary({ id: 'lsfu', type: 'single', releaseOn: '2027-07-30' });
const oldSingle = releaseSummary({ id: 'som', type: 'single', releaseOn: '2023-05-12', out: true });
const olderSingle = releaseSummary({ id: 'limd', type: 'single', releaseOn: '2023-02-03', out: true });

describe('shelves', () => {
    it('orders undated, then upcoming furthest first, then out most recent first', () => {
        expect(shelfOrder([oldEp, ep, undated, later]).map((release) => release.id)).toEqual(['album', 'later', 'ep', 'old-ep']);
    });

    it('splits albums and EPs from singles and puts the today rule between coming and out', () => {
        const shelves = shelvesOf([olderSingle, ep, single, oldEp, oldSingle]);
        expect(shelves.collections.coming.map((release) => release.id)).toEqual(['ep']);
        expect(shelves.collections.out.map((release) => release.id)).toEqual(['old-ep']);
        expect(shelves.collections.todayRule).toBe(true);
        expect(shelves.singles.out.map((release) => release.id)).toEqual(['som', 'limd']);
        expect(shelvesOf([ep, later]).collections.todayRule).toBe(false);
    });

    it('lists the coming releases with a date, soonest first, at most four', () => {
        const releases = [undated, later, ep, single, oldEp];
        expect(comingOut(releases, 4)).toEqual({ shown: [single, ep, later], more: false });
        expect(comingOut(releases, 2)).toEqual({ shown: [single, ep], more: true });
    });

    it('counts coming and out releases', () => {
        expect(shelfCounts([undated, ep, oldEp, oldSingle])).toEqual({ coming: 2, out: 2 });
    });
});
