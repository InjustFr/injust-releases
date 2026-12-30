import type { FileKind, LinkTargetType } from '../../../../contract/views';

export const FILE_KINDS: readonly FileKind[] = [
    'folder',
    'logic_project',
    'voice_memo',
    'demo',
    'mix',
    'master',
    'stems',
    'artwork',
    'visual',
    'lyrics',
    'notes',
    'other',
];

const ALLOWED: Record<FileKind, readonly LinkTargetType[]> = {
    folder: ['song', 'release', 'plan_step', 'shoot'],
    logic_project: ['song', 'stage'],
    voice_memo: ['song', 'stage'],
    demo: ['song', 'stage'],
    mix: ['song', 'stage', 'plan_step'],
    master: ['song'],
    stems: ['song', 'stage'],
    artwork: ['release', 'plan_step'],
    visual: ['song', 'stage', 'release', 'plan_step', 'shoot'],
    lyrics: ['song', 'stage'],
    notes: ['song', 'stage', 'release', 'plan_step', 'shoot'],
    other: ['song', 'stage', 'release', 'plan_step', 'shoot'],
};

export const kindAllowed = (kind: FileKind, target: LinkTargetType): boolean => ALLOWED[kind].includes(target);

export const kindsFor = (target: LinkTargetType): FileKind[] => FILE_KINDS.filter((kind) => kindAllowed(kind, target));

export const COVER_KINDS: readonly FileKind[] = ['artwork', 'visual'];

export const isCoverKind = (kind: FileKind): boolean => COVER_KINDS.includes(kind);

export const VERSIONED_KINDS: readonly FileKind[] = ['master', 'mix', 'demo'];

export const isVersioned = (kind: FileKind): boolean => VERSIONED_KINDS.includes(kind);
