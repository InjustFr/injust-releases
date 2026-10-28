import { describe, expect, it } from 'vitest';
import { CadenceOutOfRange } from '../../../../src/main/Domain/Preferences/Exception/CadenceOutOfRange';
import { InvalidPlatforms } from '../../../../src/main/Domain/Preferences/Exception/InvalidPlatforms';
import { PostPlatforms } from '../../../../src/main/Domain/Preferences/PostPlatforms';
import { PublishingSettings } from '../../../../src/main/Domain/Preferences/PublishingSettings';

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
});
