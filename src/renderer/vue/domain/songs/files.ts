import type { FileKind, FileLinkView, SongDetailView, StageView } from '../../../../contract/views';

export type SongFileGroupKey =
    'master' | 'mix' | 'demo' | 'voice_memo' | 'stems' | 'logic_project' | 'songFolder' | 'lyrics' | 'notes' | 'visual' | 'other';

export const SONG_FILE_GROUPS: readonly SongFileGroupKey[] = [
    'master',
    'mix',
    'demo',
    'voice_memo',
    'stems',
    'logic_project',
    'songFolder',
    'lyrics',
    'notes',
    'visual',
    'other',
];

export interface SongFile {
    file: FileLinkView;
    stage: StageView | null;
}

export interface SongFileGroup {
    key: SongFileGroupKey;
    files: SongFile[];
}

export interface SongFiles {
    groups: SongFileGroup[];
    count: number;
    all: FileLinkView[];
}

const GROUP_OF: Record<FileKind, SongFileGroupKey> = {
    master: 'master',
    mix: 'mix',
    demo: 'demo',
    voice_memo: 'voice_memo',
    stems: 'stems',
    logic_project: 'logic_project',
    folder: 'songFolder',
    lyrics: 'lyrics',
    notes: 'notes',
    visual: 'visual',
    artwork: 'other',
    other: 'other',
};

type SongFileSource = Pick<SongDetailView, 'masters' | 'files' | 'stages'>;

export function everySongFile(song: SongFileSource): SongFile[] {
    return [
        ...song.masters.map((file) => ({ file, stage: null })),
        ...song.files.map((file) => ({ file, stage: null })),
        ...song.stages.flatMap((stage) => stage.files.map((file) => ({ file, stage }))),
    ];
}

export function songFiles(song: SongFileSource, stageId: string | null = null): SongFiles {
    const every = everySongFile(song);
    const shown = stageId === null ? every : every.filter((entry) => entry.stage?.id === stageId);
    const groups = SONG_FILE_GROUPS.map((key) => ({ key, files: shown.filter((entry) => GROUP_OF[entry.file.kind] === key) })).filter(
        (group) => group.files.length > 0,
    );
    return { groups, count: shown.length, all: every.map((entry) => entry.file) };
}

const byVersionThenNewest = (a: FileLinkView, b: FileLinkView): number =>
    (b.version ?? -1) - (a.version ?? -1) || b.addedAt.localeCompare(a.addedAt);

export function newestMix(song: SongFileSource): FileLinkView | null {
    const mixes = everySongFile(song)
        .map((entry) => entry.file)
        .filter((file) => file.kind === 'mix' && file.playable && !file.missing)
        .sort(byVersionThenNewest);
    return mixes[0] ?? null;
}
