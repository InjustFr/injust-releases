import { describe, expect, it } from 'vitest';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { newId } from '../../../../src/main/Domain/Shared/Id';
import { NOW } from '../../../support/SongFixtures';
import { day, newRelease, planOf, stepOf, withStep } from '../../../support/ReleaseFixtures';

describe('Plan deadlines and order', () => {
    it('P2 derives a deadline from D and the offset, or from the pinned day', () => {
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const plan = withStep(planOf(ep), 'photo_shoot', { pinnedOn: day('2027-06-20'), moved: true });
        expect(plan.deadlineOf(stepOf(plan, 'spotify_pitch'), ep.releaseOn())?.toString()).toBe('2027-08-20');
        expect(plan.deadlineOf(stepOf(plan, 'stats_reviewed'), ep.releaseOn())?.toString()).toBe('2027-10-15');
        expect(plan.deadlineOf(stepOf(plan, 'photo_shoot'), ep.releaseOn())?.toString()).toBe('2027-06-20');
        expect(plan.deadlineOf(stepOf(plan, 'spotify_pitch'), null)).toBeNull();
        expect(plan.deadlineOf(stepOf(plan, 'photo_shoot'), null)?.toString()).toBe('2027-06-20');
    });

    it('P3 moves unpinned steps with D and keeps their offset and status', () => {
        const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
        const plan = withStep(planOf(ep), 'spotify_pitch', { status: 'done' });
        const pitch = stepOf(plan, 'spotify_pitch');
        expect(plan.deadlineOf(pitch, day('2027-09-24'))?.toString()).toBe('2027-08-27');
        expect([pitch.offsetDays(), pitch.status()]).toEqual([-28, 'done']);
    });

    it('P2 derives deadlines across the year boundary, the leap day and daylight saving changes', () => {
        const winter = newRelease('Sick Of Me', 'single', '2027-01-08');
        const plan = planOf(winter);
        const deadline = (key: Parameters<typeof stepOf>[1], releaseOn: string) =>
            plan.deadlineOf(stepOf(plan, key), day(releaseOn))?.toString();
        expect(deadline('mix_approved', '2027-01-08')).toBe('2026-11-13');
        expect(deadline('distribution_submitted', '2027-01-08')).toBe('2026-12-04');
        expect(deadline('stats_reviewed', '2027-01-08')).toBe('2027-02-05');
        expect(deadline('snippet_posted', '2028-03-03')).toBe('2028-02-25');
        expect(deadline('countdown_posted', '2028-03-03')).toBe('2028-02-29');
        expect(deadline('replies_48h', '2028-03-03')).toBe('2028-03-05');
        expect(deadline('snippet_posted', '2027-04-02')).toBe('2027-03-26');
        expect(deadline('countdown_posted', '2026-10-30')).toBe('2026-10-27');
        expect(deadline('spotify_pitch', '2026-11-20')).toBe('2026-10-23');
    });

    it('lists the single slots by rank', () => {
        const album = newRelease('Darkest Memories', 'album', '2027-09-17');
        expect(
            planOf(album)
                .slotSteps()
                .map(({ rank, step }) => [rank, step.key()]),
        ).toEqual([
            [1, 'lead_single_out'],
            [2, 'second_single_out'],
        ]);
        expect(planOf(newRelease('Single', 'single')).slotSteps()).toEqual([]);
    });

    it('P9 orders by deadline (none last), then offset, then position, then id', () => {
        const releaseId = newId<'Release'>();
        const base = {
            title: 'Custom',
            notes: null,
            phase: 'promotion' as const,
            pinnedOn: null,
            moved: false,
            status: 'todo' as const,
            completedAt: null,
            createdAt: NOW,
        };
        const step = (id: string, offsetDays: number, position: number, pinnedOn: string | null = null) => ({
            ...base,
            id: id as ReturnType<typeof newId<'PlanStep'>>,
            key: null,
            offsetDays,
            position,
            pinnedOn: pinnedOn === null ? null : day(pinnedOn),
            moved: pinnedOn !== null,
        });
        const plan = Plan.restore({
            releaseId,
            steps: [
                step('01J0000000000000000000000E', -7, 1),
                step('01J0000000000000000000000D', -7, 0),
                step('01J0000000000000000000000C', -28, 5),
                step('01J0000000000000000000000B', 0, 2, '2027-01-01'),
                step('01J0000000000000000000000A', -7, 1),
            ],
        });
        expect(plan.ordered(day('2027-09-17')).map((candidate) => candidate.id().slice(-1))).toEqual(['B', 'C', 'D', 'A', 'E']);
        expect(plan.ordered(null).map((candidate) => candidate.id().slice(-1))).toEqual(['B', 'C', 'D', 'A', 'E']);
    });
});
