import { describe, expect, it } from 'vitest';
import type { TaskFeedItem } from '../../../../src/contract/taskFeed';
import { mossyDewContent, mossyDewDifference } from '../../../../src/main/Tasks/Application/MossyDewDifference';

const item = (fields: Partial<TaskFeedItem>): TaskFeedItem => ({
    id: 'step:1',
    kind: 'step',
    rev: 'aaaaaaaa',
    title: 'Cover reveal',
    due: '2027-07-09',
    tags: [' Untitled EP '],
    block: 'Notes',
    ...fields,
});

describe('MossyDew difference (T16)', () => {
    it('adds the release to a step and a needed-by stage only, and cuts to 200 code points', () => {
        expect(mossyDewContent(item({})).title).toBe('Cover reveal · Untitled EP');
        expect(mossyDewContent(item({ kind: 'stage' })).title).toBe('Cover reveal · Untitled EP');
        expect(mossyDewContent(item({ kind: 'stage', due: null })).title).toBe('Cover reveal');
        expect(mossyDewContent(item({ kind: 'post' })).title).toBe('Cover reveal');
        const long = mossyDewContent(item({ kind: 'post', title: '🎸'.repeat(300) })).title;
        expect(Array.from(long)).toHaveLength(200);
        expect(long.endsWith('🎸')).toBe(true);
    });

    it('keeps the items late, undated or due within 14 days', () => {
        const open = [
            item({ id: 'late', due: '2027-06-01' }),
            item({ id: 'undated', due: null }),
            item({ id: 'last', due: '2027-07-15' }),
            item({ id: 'later', due: '2027-07-16' }),
        ];
        const difference = mossyDewDifference({ today: '2027-07-01', open, closed: [] }, []);
        expect(difference.creates.map((one) => one.id)).toEqual(['late', 'undated', 'last']);
    });
});
