import { describe, expect, it } from 'vitest';
import { mixGate, releaseRef, stageItem, stepItem } from '../testing/fixtures';
import { agendaRows } from './rows';

describe('agenda rows', () => {
    const gate = stepItem({
        id: 'mixes',
        templateKey: 'mix_approved',
        deadline: '2027-07-09',
        gate: mixGate(['done', 'in_progress', 'todo']),
    });
    const snh = stageItem({ id: 'snh', song: { id: 's2', title: 'She Needs Help' } });
    const nge = stageItem({ id: 'nge', song: { id: 's3', title: 'Never Good Enough' }, stageStatus: 'todo' });
    const instrumentals = stepItem({ id: 'instrumentals', templateKey: 'instrumental_bounced', deadline: '2027-07-09' });

    it('nests the open stages under the gate of the same release and day', () => {
        expect(agendaRows([snh, nge, gate, instrumentals])).toEqual([
            { kind: 'step', item: gate, nested: [snh, nge] },
            { kind: 'step', item: instrumentals, nested: [] },
        ]);
    });

    it('keeps stages as their own rows when no gate of theirs is listed with them', () => {
        const otherRelease = stageItem({ id: 'other', release: releaseRef({ id: 'single', title: 'Life’s So Fucked Up' }) });
        const mastering = stageItem({ id: 'master', stage: 'mastering' });
        const otherDay = stageItem({ id: 'later', deadline: '2027-07-16' });
        expect(agendaRows([otherRelease, mastering, otherDay, gate]).map((row) => [row.kind, row.item.id])).toEqual([
            ['stage', 'other'],
            ['stage', 'master'],
            ['stage', 'later'],
            ['step', 'mixes'],
        ]);
    });
});
