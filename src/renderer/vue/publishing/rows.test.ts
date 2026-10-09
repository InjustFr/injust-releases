import { describe, expect, it } from 'vitest';
import { postView, releaseRef } from '../testing/fixtures';
import { postFootage, postRelease, postState, postTails, postWhen } from './rows';

describe('post rows', () => {
    const single = releaseRef({ id: 'lsfu', title: 'Life’s So Fucked Up', type: 'single', releaseOn: '2027-07-30' });

    it('ends the sub-line with the day around release, the step, a move and a post no longer planned', () => {
        expect(postTails(postView({ origin: 'week', moment: 'eve', release: single }))).toEqual([{ key: 'publishing.row.dayBefore' }]);
        expect(postTails(postView({ origin: 'week', moment: 'day_after', release: single }))).toEqual([{ key: 'publishing.row.dayAfter' }]);
        expect(postTails(postView({ origin: 'step', release: single }))).toEqual([{ key: 'publishing.row.step' }]);
        expect(postTails(postView({ moved: true, plannedDay: '2027-07-03', outOfPlan: true }))).toEqual([
            { key: 'publishing.row.movedFrom', day: '2027-07-03' },
            { key: 'publishing.row.outOfPlan' },
        ]);
        expect(postRelease(postView({ release: single }))).toBeNull();
        expect(postRelease(postView({ origin: 'week', release: single }))).toBe(single);
    });

    it('names the planned shoot the footage comes from, only while the post is open', () => {
        expect(postFootage(postView({ footage: { source: 'video_shoot', from: '2027-08-13' } }))).toEqual({
            key: 'publishing.row.footageVideo',
            day: '2027-08-13',
        });
        expect(postFootage(postView({ footage: { source: 'post_release_shoot', from: '2027-08-13' } }))?.key).toBe(
            'publishing.row.footagePost',
        );
        expect(postFootage(postView({ status: 'done', footage: { source: 'video_shoot', from: '2027-08-13' } }))).toBeNull();
        expect(postFootage(postView({ footage: { source: 'studio', from: '2027-08-13' } }))).toBeNull();
    });

    it('marks missed posts muted and only posting steps late', () => {
        expect(postState(postView({ missed: true }))).toBe('missed');
        expect(postState(postView({ origin: 'step', late: true }))).toBe('late');
        expect(postState(postView({ status: 'skipped', missed: true }))).toBe('skipped');
        expect(postState(postView())).toBe('open');
    });

    it('shows the moment on release day, the day of publishing when another, and the relative day', () => {
        const today = '2027-07-01';
        expect(postWhen(postView({ moment: 'morning' }), today, null, true)).toEqual({ kind: 'moment', moment: 'morning' });
        expect(postWhen(postView({ status: 'done', day: '2027-07-01' }), today, '2027-07-02', false)).toEqual({
            kind: 'published',
            day: '2027-07-02',
        });
        expect(postWhen(postView({ missed: true, day: '2027-06-28' }), today, null, false)).toEqual({ kind: 'missed' });
        expect(postWhen(postView({ origin: 'step', late: true, day: '2027-06-25' }), today, null, false)).toEqual({
            kind: 'late',
            days: 6,
        });
        expect(postWhen(postView({ day: '2027-07-09' }), today, null, false)).toEqual({
            kind: 'relative',
            relative: { kind: 'in', days: 8 },
        });
    });
});
