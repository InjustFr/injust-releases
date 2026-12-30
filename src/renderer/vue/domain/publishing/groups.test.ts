import { describe, expect, it } from 'vitest';
import { postView, publishingView, releaseRef } from '../../testing/fixtures';
import { postGroups, visiblePosts } from './groups';

describe('post groups', () => {
    const post = (day: string, key = `r:${day}`) => postView({ key, day });
    const single = releaseRef({ id: 'lsfu', title: 'Life’s So Fucked Up', type: 'single', releaseOn: '2027-07-30' });

    it('folds the missed posts, then splits this week, next week and the later weeks by Friday', () => {
        const groups = postGroups(
            publishingView({
                missed: [post('2027-06-27')],
                posts: [post('2027-07-01'), post('2027-07-03'), post('2027-07-09'), post('2027-07-11'), post('2027-07-21')],
            }),
        );
        expect(groups.missed.map((entry) => entry.day)).toEqual(['2027-06-27']);
        expect(groups.thisWeek.entries.map((entry) => (entry.type === 'post' ? entry.post.day : entry.day))).toEqual(['2027-07-01']);
        expect(groups.nextWeek.entries).toHaveLength(2);
        expect(groups.later.map((week) => week.weekEnd)).toEqual(['2027-07-16', '2027-07-23']);
        expect(groups.laterCount).toBe(2);
    });

    it('holds every post of a release day in its one inverse row, even an empty one', () => {
        const morning = postView({ key: 'w:lsfu:0:0', origin: 'week', day: '2027-07-30', moment: 'morning', release: single });
        const evening = postView({ key: 'w:lsfu:0:2', origin: 'week', day: '2027-07-30', moment: 'evening', release: single });
        const groups = postGroups(
            publishingView({
                posts: [post('2027-07-28'), morning, evening],
                releaseDays: [
                    { day: '2027-07-30', releases: [single] },
                    { day: '2027-08-06', releases: [single] },
                ],
            }),
        );
        const week = groups.later[0];
        expect(week?.entries.map((entry) => entry.type)).toEqual(['post', 'release-day']);
        const day = week?.entries[1];
        expect(day?.type === 'release-day' ? day.posts.map((entry) => entry.key) : []).toEqual(['w:lsfu:0:0', 'w:lsfu:0:2']);
        expect(groups.later[1]?.entries).toEqual([{ type: 'release-day', day: '2027-08-06', releases: [single], posts: [] }]);
        expect(groups.laterCount).toBe(3);
    });

    it('lists the visible posts in order for keyboard focus', () => {
        const late = postView({ key: 's:cover', origin: 'step', day: '2027-06-17', late: true });
        const groups = postGroups(
            publishingView({ late: [late], missed: [post('2027-06-29')], posts: [post('2027-07-01'), post('2027-07-21')] }),
        );
        expect(visiblePosts(groups, false, false).map((entry) => entry.day)).toEqual(['2027-06-17', '2027-07-01']);
        expect(visiblePosts(groups, true, true).map((entry) => entry.day)).toEqual([
            '2027-06-29',
            '2027-06-17',
            '2027-07-01',
            '2027-07-21',
        ]);
    });
});
