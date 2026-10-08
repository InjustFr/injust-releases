import { describe, expect, it } from 'vitest';
import { SingleNotBeforeParent } from '../../../../src/main/Domain/Catalog/Exception/SingleNotBeforeParent';
import { SingleShiftedIntoThePast } from '../../../../src/main/Domain/Catalog/Exception/SingleShiftedIntoThePast';
import { SingleSchedule } from '../../../../src/main/Domain/Catalog/SingleSchedule';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { LATER } from '../../../support/SongFixtures';
import { TODAY, day, newRelease, planOf, singleOf, withStep } from '../../../support/ReleaseFixtures';

const defaultDay = (...args: Parameters<typeof SingleSchedule.defaultDate>): [string, number | null] | null => {
    const date = SingleSchedule.defaultDate(...args);
    return date === null ? null : [date.day.toString(), date.slot];
};

describe('SingleSchedule', () => {
    describe('K7 default date', () => {
        it('takes the lead single slot: EP D−49, album D−63', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            const album = newRelease('Darkest Memories', 'album', '2027-09-17');
            expect(defaultDay(ep, planOf(ep), [], TODAY)).toEqual(['2027-07-30', 1]);
            expect(defaultDay(album, planOf(album), [], TODAY)).toEqual(['2027-07-16', 1]);
        });

        it('takes the second slot of an album (D−35) once the lead single is scheduled', () => {
            const album = newRelease('Darkest Memories', 'album', '2027-09-17');
            const lead = singleOf(album, 'Life’s So Fucked Up', '2027-07-16');
            expect(defaultDay(album, planOf(album), [lead], TODAY)).toEqual(['2027-08-13', 2]);
        });

        it('honours a moved or pinned slot step', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            const moved = withStep(planOf(ep), 'lead_single_out', { offsetDays: -56, moved: true });
            const pinned = withStep(planOf(ep), 'lead_single_out', { pinnedOn: day('2027-07-09'), moved: true });
            expect(defaultDay(ep, moved, [], TODAY)).toEqual(['2027-07-23', 1]);
            expect(defaultDay(ep, pinned, [], TODAY)).toEqual(['2027-07-09', 1]);
        });

        it('does not fill a slot with an unscheduled single', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            const undated = singleOf(ep, 'Break Me', null);
            expect(defaultDay(ep, planOf(ep), [undated], TODAY)).toEqual(['2027-07-30', 1]);
        });

        it('falls back to the latest single + 28, pulled back to the parent − 28', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            const lead = singleOf(ep, 'Life’s So Fucked Up', '2027-07-30');
            expect(defaultDay(ep, planOf(ep), [lead], TODAY)).toEqual(['2027-08-20', null]);
            const late = newRelease('Untitled EP', 'ep', '2027-12-31');
            const wednesday = singleOf(late, 'Life’s So Fucked Up', '2027-07-28');
            expect(defaultDay(late, planOf(late), [wednesday], TODAY)).toEqual(['2027-08-20', null]);
            const friday = singleOf(late, 'Life’s So Fucked Up', '2027-07-30');
            expect(defaultDay(late, planOf(late), [friday], TODAY)).toEqual(['2027-08-27', null]);
        });

        it('gives an album’s third single the fallback date', () => {
            const album = newRelease('Darkest Memories', 'album', '2027-09-17');
            const singles = [singleOf(album, 'A', '2027-07-16'), singleOf(album, 'B', '2027-08-13')];
            expect(defaultDay(album, planOf(album), singles, TODAY)).toEqual(['2027-08-20', null]);
        });

        it('uses the parent − 28 when there is no slot and no single', () => {
            const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
            expect(defaultDay(ep, Plan.empty(ep.id()), [], TODAY)).toEqual(['2027-08-20', null]);
        });

        it('has no default without the parent’s date, or before today', () => {
            const undated = newRelease('Untitled EP', 'ep');
            expect(defaultDay(undated, planOf(undated), [], TODAY)).toBeNull();
            const soon = newRelease('Untitled EP', 'ep', '2026-11-13');
            expect(defaultDay(soon, planOf(soon), [], TODAY)).toBeNull();
            const exact = newRelease('Untitled EP', 'ep', '2026-11-26');
            expect(defaultDay(exact, planOf(exact), [], TODAY)).toEqual(['2026-10-08', 1]);
        });
    });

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
