import { describe, expect, it } from 'vitest';
import { SingleNotBeforeParent } from '../../../../src/main/Catalog/Domain/Exception/SingleNotBeforeParent';
import { SingleShiftedIntoThePast } from '../../../../src/main/Catalog/Domain/Exception/SingleShiftedIntoThePast';
import { SingleSchedule } from '../../../../src/main/Catalog/Domain/SingleSchedule';
import { LATER } from '../../../support/SongFixtures';
import { TODAY, day, newRelease, singleOf } from '../../../support/ReleaseFixtures';

describe('SingleSchedule', () => {
    describe('K8 single before parent', () => {
        it('refuses a single on or after its parent’s day', () => {
            const parent = { title: 'Untitled EP', day: day('2027-09-17') };
            expect(() => {
                SingleSchedule.ensureBefore({ title: 'She Needs Help', day: day('2027-09-17') }, parent);
            }).toThrow(SingleNotBeforeParent);
            expect(() => {
                SingleSchedule.ensureBefore({ title: 'She Needs Help', day: day('2027-09-18') }, parent);
            }).toThrow(
                expect.objectContaining({ params: { single: 'She Needs Help', parent: 'Untitled EP', day: '2027-09-17' } }) as Error,
            );
            SingleSchedule.ensureBefore({ title: 'She Needs Help', day: day('2027-09-16') }, parent);
        });

        it('shifts every scheduled single that is not out', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            const out = singleOf(ep, 'Sick Of Me', '2026-10-01');
            const upcoming = singleOf(ep, 'She Needs Help', '2027-07-30');
            const undated = singleOf(ep, 'Break Me', null);
            SingleSchedule.shift([out, upcoming, undated], 7, TODAY, LATER);
            expect([out, upcoming, undated].map((single) => single.releaseOn()?.toString() ?? null)).toEqual([
                '2026-10-01',
                '2027-08-06',
                null,
            ]);
            expect(upcoming.updatedAt()).toEqual(LATER);
        });

        it('refuses a shift that would move a single to today or earlier, and moves nothing', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            const far = singleOf(ep, 'She Needs Help', '2027-07-30');
            const near = singleOf(ep, 'Break Me', '2026-10-10');
            expect(() => {
                SingleSchedule.shift([far, near], -2, TODAY, LATER);
            }).toThrow(SingleShiftedIntoThePast);
            expect(() => {
                SingleSchedule.shift([far, near], -2, TODAY, LATER);
            }).toThrow(expect.objectContaining({ params: { single: 'Break Me', day: '2026-10-08' } }) as Error);
            expect([far, near].map((single) => single.releaseOn()?.toString())).toEqual(['2027-07-30', '2026-10-10']);
            SingleSchedule.shift([far, near], -1, TODAY, LATER);
            expect(near.releaseOn()?.toString()).toBe('2026-10-09');
        });
    });
});
