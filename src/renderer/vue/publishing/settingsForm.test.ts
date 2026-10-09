import { describe, expect, it } from 'vitest';
import { EVERY_DAYS_CHOICES, lastTicked, postFirstOn, togglePlatform, WEEK_POSTS_CHOICES } from './settingsForm';

describe('publishing settings form (A5)', () => {
    it('offers every rhythm and count in range', () => {
        expect(EVERY_DAYS_CHOICES).toEqual([1, 2, 3, 4, 5, 6, 7]);
        expect(WEEK_POSTS_CHOICES).toEqual([0, 1, 2, 3]);
    });

    it('never empties the platforms and keeps their order', () => {
        expect(togglePlatform(['instagram', 'tiktok'], 'tiktok', false)).toEqual(['instagram']);
        expect(togglePlatform(['instagram'], 'instagram', false)).toEqual(['instagram']);
        expect(togglePlatform(['tiktok'], 'instagram', true)).toEqual(['tiktok', 'instagram']);
        expect(lastTicked(['tiktok'], 'tiktok')).toBe(true);
        expect(lastTicked(['tiktok', 'instagram'], 'tiktok')).toBe(false);
    });

    it('moves the chosen platform first', () => {
        expect(postFirstOn(['instagram', 'tiktok', 'youtube_shorts'], 'youtube_shorts')).toEqual(['youtube_shorts', 'instagram', 'tiktok']);
        expect(postFirstOn(['instagram'], 'tiktok')).toEqual(['instagram']);
    });
});
