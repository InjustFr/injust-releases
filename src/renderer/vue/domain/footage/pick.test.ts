import { describe, expect, it } from 'vitest';
import { clipView, fileLink, postView } from '../../testing/fixtures';
import { initialPicks, pickedElsewhere, pickGroups, pickTargetOf, postChoices } from './pick';

const clip = (id: string, over: Parameters<typeof clipView>[0] = {}) => clipView({ link: fileLink({ id, name: `${id}.mov` }), ...over });
const pickedFor = (key: string, status: 'todo' | 'done' = 'todo') => ({
    key,
    day: '2027-08-21',
    kind: 'guitar_playthrough' as const,
    song: null,
    status,
});

describe('pick clips for a post (J6)', () => {
    const target = {
        key: 'r:2027-08-21',
        kind: 'guitar_playthrough' as const,
        song: { id: 'snh', title: 'She Needs Help' },
        seriesId: 'perf',
    };

    it('puts the song’s clips of the post’s kind first, then other kinds, any song and not sorted; used ones are hidden', () => {
        const groups = pickGroups(
            [
                clip('ready'),
                clip('here', { state: 'used', pickedFor: pickedFor('r:2027-08-21', 'done') }),
                clip('gone', { state: 'used', usedOn: '2027-08-01', usedByHand: true }),
                clip('perf', { kind: 'performance' }),
                clip('any', { song: null, kind: 'mood_broll' }),
                clip('raw', { song: null, kind: null, state: 'unsorted' }),
                clip('nge', { song: { id: 'nge', title: 'Never Good Enough' } }),
            ],
            target,
        );
        expect(groups.ready.map((entry) => entry.link.id)).toEqual(['ready', 'here']);
        expect(groups.other.map((entry) => entry.link.id)).toEqual(['perf']);
        expect(groups.any.map((entry) => entry.link.id)).toEqual(['any']);
        expect(groups.unsorted.map((entry) => entry.link.id)).toEqual(['raw']);
    });

    it('lists the clips shot for the video’s series first', () => {
        const groups = pickGroups([clip('other'), clip('hour', { seriesId: 'hour' }), clip('mine', { seriesId: 'perf' })], target);
        expect(groups.ready.map((entry) => entry.link.id)).toEqual(['mine', 'other', 'hour']);
    });

    it('starts from the post’s own picks and sees picks of other posts', () => {
        const clips = [
            clip('a', { state: 'picked', pickedFor: pickedFor('r:2027-08-21') }),
            clip('b'),
            clip('c', { pickedFor: pickedFor('r:2027-08-23') }),
        ];
        expect(initialPicks(clips, 'r:2027-08-21')).toEqual(['a']);
        expect(pickedElsewhere(clips[2] ?? clip('x'), 'r:2027-08-21')).toBe(true);
        expect(pickedElsewhere(clips[0] ?? clip('x'), 'r:2027-08-21')).toBe(false);
        expect(pickTargetOf(postView({ key: 'k', kind: 'performance', song: null }))).toEqual({
            key: 'k',
            kind: 'performance',
            song: null,
            seriesId: null,
        });
    });

    it('offers the open posts of the last 14 days and the next 8 weeks, the clip’s song first', () => {
        const song = { id: 'snh', title: 'She Needs Help' };
        const view = {
            late: [],
            missed: [postView({ key: 'old', day: '2027-08-01', missed: true }), postView({ key: 'm', day: '2027-08-10', missed: true })],
            posts: [
                postView({ key: 'a', day: '2027-08-21' }),
                postView({ key: 'b', day: '2027-08-25', song }),
                postView({ key: 'done', day: '2027-08-22', status: 'done' }),
                postView({ key: 'far', day: '2027-10-30' }),
            ],
        };
        expect(postChoices(view, 'snh', '2027-08-20').map((post) => post.key)).toEqual(['b', 'm', 'a']);
        expect(postChoices(view, null, '2027-08-20').map((post) => post.key)).toEqual(['m', 'a', 'b']);
    });
});
