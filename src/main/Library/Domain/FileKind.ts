export const FileKind = {
    Folder: 'folder',
    LogicProject: 'logic_project',
    VoiceMemo: 'voice_memo',
    Demo: 'demo',
    Mix: 'mix',
    Master: 'master',
    Stems: 'stems',
    Artwork: 'artwork',
    Visual: 'visual',
    Lyrics: 'lyrics',
    Notes: 'notes',
    Other: 'other',
} as const;
export type FileKind = (typeof FileKind)[keyof typeof FileKind];

export const FILE_KINDS: readonly FileKind[] = Object.values(FileKind);

export function isFileKind(raw: string): raw is FileKind {
    return (FILE_KINDS as readonly string[]).includes(raw);
}
