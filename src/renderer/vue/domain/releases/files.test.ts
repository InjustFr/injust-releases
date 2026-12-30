import { describe, expect, it } from 'vitest';
import type { PlanStepView } from '../../../../contract/views';
import { fileLink } from '../../testing/fixtures';
import { releaseFiles } from './files';

const release = { type: 'release' as const, id: 'ep' };

const step = (id: string, files: PlanStepView['files']): PlanStepView => ({
    id,
    templateKey: 'press_kit_updated',
    title: null,
    notes: null,
    phase: 'promotion',
    offsetDays: -35,
    deadline: null,
    pinnedOn: null,
    templateOffsetDays: -35,
    moved: false,
    status: 'todo',
    completedAt: null,
    overdue: false,
    dueSoon: false,
    deletable: false,
    gate: null,
    files,
    shoot: null,
    video: null,
    videoMissing: null,
    review: false,
    clips: null,
});

describe('releaseFiles', () => {
    it('groups the release’s files as folder, artwork, visuals, notes, then other, and counts the step files too', () => {
        const files = [
            fileLink({ id: 'notes', kind: 'notes', target: release }),
            fileLink({ id: 'cover', kind: 'artwork', target: release }),
            fileLink({ id: 'folder', kind: 'folder', target: release }),
            fileLink({ id: 'other', kind: 'other', target: release }),
            fileLink({ id: 'visual', kind: 'visual', target: release }),
        ];
        const kit = fileLink({ id: 'kit', kind: 'other', target: { type: 'plan_step', id: 'press' } });
        const result = releaseFiles(files, [step('press', [kit]), step('empty', [])]);
        expect(result.groups.map((group) => [group.key, group.files.map((file) => file.id)])).toEqual([
            ['folder', ['folder']],
            ['artwork', ['cover']],
            ['visual', ['visual']],
            ['notes', ['notes']],
            ['other', ['other']],
        ]);
        expect(result.onSteps.map((entry) => [entry.file.id, entry.step.id])).toEqual([['kit', 'press']]);
        expect(result.count).toBe(6);
    });

    it('is empty without files', () => {
        expect(releaseFiles([], [])).toEqual({ groups: [], onSteps: [], count: 0 });
    });
});
