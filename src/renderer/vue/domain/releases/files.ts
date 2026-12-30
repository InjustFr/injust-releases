import type { FileKind, FileLinkView, PlanStepView } from '../../../../contract/views';

export type FileGroupKey = 'folder' | 'artwork' | 'visual' | 'notes' | 'mix' | 'other';

const GROUPS: readonly FileGroupKey[] = ['folder', 'artwork', 'visual', 'notes', 'mix', 'other'];

const groupOf = (kind: FileKind): FileGroupKey => ((GROUPS as readonly string[]).includes(kind) ? (kind as FileGroupKey) : 'other');

export interface StepFile {
    file: FileLinkView;
    step: PlanStepView;
}

export interface ReleaseFiles {
    groups: { key: FileGroupKey; files: FileLinkView[] }[];
    onSteps: StepFile[];
    count: number;
}

export function releaseFiles(files: readonly FileLinkView[], steps: readonly PlanStepView[]): ReleaseFiles {
    const groups = GROUPS.map((key) => ({ key, files: files.filter((file) => groupOf(file.kind) === key) })).filter(
        (group) => group.files.length > 0,
    );
    const onSteps = steps.flatMap((step) => step.files.map((file) => ({ file, step })));
    return { groups, onSteps, count: files.length + onSteps.length };
}
