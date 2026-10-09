import { describe, expect, it } from 'vitest';
import { Plan } from '../../../../src/main/Domain/Planning/Plan';
import { StepKey } from '../../../../src/main/Domain/Planning/Template/StepKey';
import { Campaigns } from '../../../../src/main/Domain/Publishing/Campaigns';
import { PromotionDayOutOfRange } from '../../../../src/main/Domain/Publishing/Exception/PromotionDayOutOfRange';
import { ShelvedSongNotPromotable } from '../../../../src/main/Domain/Publishing/Exception/ShelvedSongNotPromotable';
import { MarkType, type PromotionMark } from '../../../../src/main/Domain/Publishing/PromotionMark';
import { PromotionState, PromotionTimeline } from '../../../../src/main/Domain/Publishing/PromotionTimeline';
import { SongPromotion, type PromotionContext } from '../../../../src/main/Domain/Publishing/SongPromotion';
import { Day } from '../../../../src/main/Domain/Shared/Day';
import { newId, type Id } from '../../../../src/main/Domain/Shared/Id';
import { Instant } from '../../../../src/main/Domain/Shared/Instant';
import { WorkStatus } from '../../../../src/main/Domain/Shared/WorkStatus';
import { newRelease, planOf, withStep } from '../../../support/ReleaseFixtures';

const day = (iso: string): Day => Day.of(iso);
const NOW = Instant.of('2027-07-01T07:00:00Z');
const SONG = '01J9ZQ3W4X5Y6Z7A8B9C0D0010' as Id<'Song'>;
const ZONE = 'Europe/Paris';

let marks = 0;
const mark = (iso: string, type: MarkType): PromotionMark => {
    marks += 1;
    return { id: newId<'PromotionMark'>(), day: day(iso), mark: type, createdAt: Instant.ofEpochMs(1_800_000_000_000 + marks) };
};

const ep = newRelease('Untitled EP', 'ep', '2027-09-17');
const single = newRelease('Life’s So Fucked Up', 'single', '2027-07-30');

const context = (starts: PromotionContext['starts'] = [], shelvedOn: Day | null = null): PromotionContext => ({
    title: 'Darkest Memories',
    starts,
    shelvedOn,
});

const active = (timeline: PromotionTimeline, days: readonly string[]): boolean[] => days.map((iso) => timeline.isActive(day(iso)));

describe('Campaigns (M1)', () => {
    it('starts on the cover reveal deadline, moved or pinned', () => {
        expect(Campaigns.startOf(ep, planOf(ep), ZONE)?.toString()).toBe('2027-08-20');
        expect(Campaigns.startOf(ep, withStep(planOf(ep), StepKey.CoverReveal, { offsetDays: -21, moved: true }), ZONE)?.toString()).toBe(
            '2027-08-27',
        );
        expect(Campaigns.startOf(ep, withStep(planOf(ep), StepKey.CoverReveal, { pinnedOn: day('2027-08-23') }), ZONE)?.toString()).toBe(
            '2027-08-23',
        );
    });

    it('falls back to the pre-save, then to D − 21', () => {
        const noCover = withStep(planOf(single), StepKey.CoverReveal, { status: WorkStatus.Skipped, completedAt: NOW });
        expect(Campaigns.startOf(single, withStep(noCover, StepKey.PresaveLive, { pinnedOn: day('2027-07-12') }), ZONE)?.toString()).toBe(
            '2027-07-12',
        );
        expect(
            Campaigns.startOf(
                single,
                withStep(noCover, StepKey.PresaveLive, { status: WorkStatus.Skipped, completedAt: NOW }),
                ZONE,
            )?.toString(),
        ).toBe('2027-07-09');
    });

    it('keeps the day a cover reveal was done when that is earlier than its deadline', () => {
        const early = withStep(planOf(single), StepKey.CoverReveal, {
            status: WorkStatus.Done,
            completedAt: Instant.of('2027-07-05T10:00:00Z'),
        });
        expect(Campaigns.startOf(single, early, ZONE)?.toString()).toBe('2027-07-05');
        const late = withStep(planOf(single), StepKey.CoverReveal, {
            status: WorkStatus.Done,
            completedAt: Instant.of('2027-07-12T10:00:00Z'),
        });
        expect(Campaigns.startOf(single, late, ZONE)?.toString()).toBe('2027-07-09');
    });

    it('has no campaign without D or with an empty plan (P1)', () => {
        const undated = newRelease('Someday', 'single');
        expect(Campaigns.startOf(undated, planOf(undated), ZONE)).toBeNull();
        expect(Campaigns.startOf(single, Plan.empty(single.id()), ZONE)).toBeNull();
    });
});

describe('PromotionTimeline (M2–M6)', () => {
    it('joins on the campaign start and has no automatic end', () => {
        const timeline = PromotionTimeline.of([], [{ day: day('2027-08-20'), release: ep }], null);
        expect(active(timeline, ['2027-08-19', '2027-08-20', '2030-01-01'])).toEqual([false, true, true]);
        expect(timeline.activeSince(day('2027-09-01'))?.toString()).toBe('2027-08-20');
    });

    it('a start set by hand joins earlier or later, and a stop removes the song until a later campaign start', () => {
        const timeline = PromotionTimeline.of(
            [mark('2027-07-01', MarkType.Start), mark('2027-08-16', MarkType.Stop)],
            [
                { day: day('2027-07-09'), release: single },
                { day: day('2027-08-20'), release: ep },
            ],
            null,
        );
        expect(active(timeline, ['2027-06-30', '2027-07-01', '2027-08-15', '2027-08-16', '2027-08-19', '2027-08-20'])).toEqual([
            false,
            true,
            true,
            false,
            false,
            true,
        ]);
        expect(timeline.activeSince(day('2027-08-25'))?.toString()).toBe('2027-08-20');
        expect(timeline.activeSince(day('2027-08-10'))?.toString()).toBe('2027-07-01');
    });

    it('orders one day as campaign start, then start, then stop', () => {
        const stopOnCampaign = PromotionTimeline.of([mark('2027-08-20', MarkType.Stop)], [{ day: day('2027-08-20'), release: ep }], null);
        expect(stopOnCampaign.isActive(day('2027-08-20'))).toBe(false);
        const stopBefore = PromotionTimeline.of([mark('2027-08-19', MarkType.Stop)], [{ day: day('2027-08-20'), release: ep }], null);
        expect(active(stopBefore, ['2027-08-19', '2027-08-20'])).toEqual([false, true]);
    });

    it('a shelved song is never in rotation from its shelved day', () => {
        const timeline = PromotionTimeline.of([mark('2027-07-01', MarkType.Start)], [], day('2027-08-01'));
        expect(active(timeline, ['2027-07-31', '2027-08-01'])).toEqual([true, false]);
        expect(timeline.state(day('2027-08-02')).state).toBe(PromotionState.None);
    });

    it('reads each state with its days and release', () => {
        const states = (marksOf: PromotionMark[], starts: PromotionContext['starts'], today: string) =>
            PromotionTimeline.of(marksOf, starts, null).state(day(today));
        expect(states([], [], '2027-07-01')).toMatchObject({ state: 'none', since: null, joinsOn: null });
        expect(states([], [{ day: day('2027-07-09'), release: single }], '2027-07-01')).toMatchObject({
            state: 'waiting',
            joinsOn: day('2027-07-09'),
            joinsWith: single,
        });
        expect(states([mark('2027-07-12', MarkType.Start)], [], '2027-07-01')).toMatchObject({ state: 'waiting', joinsWith: null });
        expect(states([mark('2027-06-07', MarkType.Start), mark('2027-12-10', MarkType.Stop)], [], '2027-07-01')).toMatchObject({
            state: 'active',
            since: day('2027-06-07'),
            stopsOn: day('2027-12-10'),
        });
        expect(
            states(
                [mark('2027-06-07', MarkType.Start), mark('2027-07-01', MarkType.Stop)],
                [{ day: day('2027-08-20'), release: ep }],
                '2027-07-05',
            ),
        ).toMatchObject({ state: 'stopped', stoppedOn: day('2027-07-01'), backOn: day('2027-08-20'), backWith: ep });
        expect(states([mark('2027-06-07', MarkType.Start), mark('2027-07-01', MarkType.Stop)], [], '2027-07-05')).toMatchObject({
            state: 'stopped',
            backOn: null,
            backWith: null,
        });
    });
});

describe('SongPromotion (M3, M4)', () => {
    const today = day('2027-07-01');

    it('promotes from a day within a year, and leaves a song already in rotation unchanged', () => {
        const promotion = SongPromotion.of(SONG, []);
        promotion.startOn(day('2027-07-05'), context(), today, NOW, () => newId<'PromotionMark'>());
        expect(promotion.marks().map((entry) => [entry.day.toString(), entry.mark])).toEqual([['2027-07-05', 'start']]);
        promotion.startOn(day('2027-07-10'), context(), today, NOW, () => newId<'PromotionMark'>());
        expect(promotion.marks()).toHaveLength(1);
        expect(() => {
            promotion.startOn(day('2027-06-30'), context(), today, NOW, () => newId<'PromotionMark'>());
        }).toThrow(PromotionDayOutOfRange);
        expect(() => {
            promotion.stopOn(day('2028-07-01'), context(), today, NOW, () => newId<'PromotionMark'>());
        }).toThrow(PromotionDayOutOfRange);
    });

    it('refuses to promote a shelved song (M5)', () => {
        expect(() => {
            SongPromotion.of(SONG, []).startOn(today, context([], day('2027-06-01')), today, NOW, () => newId<'PromotionMark'>());
        }).toThrow(ShelvedSongNotPromotable);
    });

    it('stopping a song not in rotation changes nothing', () => {
        const promotion = SongPromotion.of(SONG, []);
        promotion.stopOn(today, context(), today, NOW, () => newId<'PromotionMark'>());
        expect(promotion.marks()).toEqual([]);
    });

    it('stop then start on the same day, and the reverse, restore the exact previous marks (Undo)', () => {
        const start = mark('2027-06-07', MarkType.Start);
        const promotion = SongPromotion.of(SONG, [start]);
        promotion.stopOn(today, context(), today, NOW, () => newId<'PromotionMark'>());
        expect(promotion.marks().map((entry) => entry.mark)).toEqual(['start', 'stop']);
        promotion.startOn(today, context(), today, NOW, () => newId<'PromotionMark'>());
        expect(promotion.marks()).toEqual([start]);

        const waiting = SongPromotion.of(SONG, []);
        const campaign = context([{ day: day('2027-08-20'), release: ep }]);
        waiting.startOn(today, campaign, today, NOW, () => newId<'PromotionMark'>());
        expect(waiting.marks()).toHaveLength(1);
        waiting.stopOn(today, campaign, today, NOW, () => newId<'PromotionMark'>());
        expect(waiting.marks()).toEqual([]);
    });

    it('a stop set ahead is taken back by a start on its day (Keep it in rotation)', () => {
        const start = mark('2027-06-07', MarkType.Start);
        const promotion = SongPromotion.of(SONG, [start]);
        promotion.stopOn(day('2027-12-10'), context(), today, NOW, () => newId<'PromotionMark'>());
        expect(promotion.state(today, context()).stopsOn?.toString()).toBe('2027-12-10');
        promotion.startOn(day('2027-12-10'), context(), today, NOW, () => newId<'PromotionMark'>());
        expect(promotion.marks()).toEqual([start]);
    });
});
