import { describe, expect, it } from 'vitest';
import { CadenceOutOfRange } from '../../../../src/main/Domain/Preferences/Exception/CadenceOutOfRange';
import { InvalidPlatforms } from '../../../../src/main/Domain/Preferences/Exception/InvalidPlatforms';
import { PostPlatforms } from '../../../../src/main/Domain/Preferences/PostPlatforms';
import { PublishingSettings } from '../../../../src/main/Domain/Preferences/PublishingSettings';
import { Day } from '../../../../src/main/Domain/Shared/Day';

const every = (n: number): PublishingSettings => PublishingSettings.of(n, 1, 3, 1, PostPlatforms.defaults(), 20);
const periods = (settings: PublishingSettings): string[] =>
    settings.earlierRhythms().map((period) => `${period.until.toString()}:${String(period.everyDays)}`);

describe('PublishingSettings (A5)', () => {
    it('defaults to Louis’s process: every 2 days; 1, 3, 1; Instagram Reels first', () => {
        const settings = PublishingSettings.defaults();
        expect([settings.everyDays, settings.dayBefore, settings.releaseDay, settings.dayAfter, settings.platforms.toString()]).toEqual([
            2,
            1,
            3,
            1,
            'instagram,tiktok,youtube_shorts',
        ]);
    });

    it.each([
        [0, 1, 3, 1],
        [8, 1, 3, 1],
        [2, 4, 3, 1],
        [2, 1, -1, 1],
        [2, 1, 3, 1.5],
    ])('refuses every %i days with %i, %i, %i posts', (every, before, on, after) => {
        expect(() => PublishingSettings.of(every, before, on, after, PostPlatforms.defaults(), 20)).toThrow(CadenceOutOfRange);
    });

    it('keeps the platforms in order, the first being where a video goes first', () => {
        const platforms = PostPlatforms.of(['tiktok', 'instagram']);
        expect([platforms.first(), [...platforms.others()], platforms.toString()]).toEqual(['tiktok', ['instagram'], 'tiktok,instagram']);
    });

    it.each([[[]], [['instagram', 'instagram']], [['facebook']], [['instagram', 'tiktok', 'youtube_shorts', 'tiktok']]])(
        'refuses the platforms %j',
        (raw) => {
            expect(() => PostPlatforms.of(raw)).toThrow(InvalidPlatforms);
        },
    );

    it('dates a change of N: the earlier N stays on the days before today, other settings change nothing', () => {
        const once = every(2).changedOn(Day.of('2026-11-25'), every(1));
        expect([once.everyDays, periods(once)]).toEqual([1, ['2026-11-25:2']]);
        const twice = once.changedOn(Day.of('2026-12-10'), every(3));
        expect(periods(twice)).toEqual(['2026-11-25:2', '2026-12-10:1']);
        expect(periods(twice.changedOn(Day.of('2026-12-20'), PublishingSettings.of(3, 0, 2, 0, PostPlatforms.defaults(), 12)))).toEqual([
            '2026-11-25:2',
            '2026-12-10:1',
        ]);
        expect([twice.everyOn(Day.of('2026-11-24')), twice.everyOn(Day.of('2026-11-25')), twice.everyOn(Day.of('2026-12-10'))]).toEqual([
            2, 1, 3,
        ]);
    });

    it('changes N again on the same day without a period of no day, and back to the earlier N forgets the change', () => {
        const once = every(2).changedOn(Day.of('2026-11-25'), every(1));
        expect(periods(once.changedOn(Day.of('2026-11-25'), every(3)))).toEqual(['2026-11-25:2']);
        expect(periods(once.changedOn(Day.of('2026-11-25'), every(2)))).toEqual([]);
    });

    it('refuses earlier rhythms out of order or out of range', () => {
        expect(() =>
            every(2).withEarlierRhythms([
                { until: Day.of('2026-11-25'), everyDays: 2 },
                { until: Day.of('2026-11-25'), everyDays: 3 },
            ]),
        ).toThrow(CadenceOutOfRange);
        expect(() => every(2).withEarlierRhythms([{ until: Day.of('2026-11-25'), everyDays: 9 }])).toThrow(CadenceOutOfRange);
    });
});
