import { FileKind, FILE_KINDS } from './FileKind';
import { FileType, FileTypes } from './FileType';
import { LibraryPath } from './LibraryPath';
import { LinkTargetType } from './LinkTarget';

const { Song, Stage, Release, PlanStep } = LinkTargetType;

const ALLOWED: Readonly<Record<FileKind, readonly LinkTargetType[]>> = {
    [FileKind.Folder]: [Song, Release],
    [FileKind.LogicProject]: [Song, Stage],
    [FileKind.VoiceMemo]: [Song, Stage],
    [FileKind.Demo]: [Song, Stage],
    [FileKind.Mix]: [Song, Stage, PlanStep],
    [FileKind.Master]: [Song],
    [FileKind.Stems]: [Song, Stage],
    [FileKind.Artwork]: [Release, PlanStep],
    [FileKind.Visual]: [Song, Release, PlanStep],
    [FileKind.Lyrics]: [Song, Stage],
    [FileKind.Notes]: [Song, Stage, Release, PlanStep],
    [FileKind.Other]: [Song, Stage, Release, PlanStep],
};

const VERSIONED: readonly FileKind[] = [FileKind.Master, FileKind.Mix, FileKind.Demo];
const NOTE_EXTENSIONS: ReadonlySet<string> = new Set(['docx', 'md', 'txt', 'pdf', 'pages']);
const VOICE_MEMO_NAMES = /^(nouvel enregistrement|new recording)/u;
const VOICE_MEMO_FOLDERS = /^(enregistrement|voice memos$|mémos vocaux$)/u;
const ARTWORK_NAMES = /artwork|cover|pochette/u;
const LYRICS_NAMES = /paroles|lyrics/u;

const lower = (value: string): string => value.normalize('NFC').toLowerCase();

function audioKind(path: string): FileKind {
    const name = lower(LibraryPath.baseName(path));
    if (name.includes('master')) {
        return FileKind.Master;
    }
    if (name.includes('stem')) {
        return FileKind.Stems;
    }
    if (name.includes('mix')) {
        return FileKind.Mix;
    }
    const memoFolder = LibraryPath.folders(path).some((folder) => VOICE_MEMO_FOLDERS.test(lower(folder)));
    if (VOICE_MEMO_NAMES.test(name) || (LibraryPath.extension(path) === 'm4a' && memoFolder)) {
        return FileKind.VoiceMemo;
    }
    return FileKind.Demo;
}

function documentKind(path: string): FileKind {
    const name = lower(LibraryPath.baseName(path));
    const folder = lower(LibraryPath.baseName(LibraryPath.parent(path)));
    if (LYRICS_NAMES.test(name) || LYRICS_NAMES.test(folder)) {
        return FileKind.Lyrics;
    }
    return NOTE_EXTENSIONS.has(LibraryPath.extension(path)) ? FileKind.Notes : FileKind.Other;
}

function guess(path: string, isDirectory: boolean): FileKind {
    const type = FileTypes.of(path, isDirectory).type;
    switch (type) {
        case FileType.Folder:
            return FileKind.Folder;
        case FileType.LogicProject:
            return FileKind.LogicProject;
        case FileType.Audio:
            return audioKind(path);
        case FileType.Image:
        case FileType.ImageOther:
            return ARTWORK_NAMES.test(lower(LibraryPath.baseName(path))) ? FileKind.Artwork : FileKind.Visual;
        case FileType.Markdown:
        case FileType.Document:
            return documentKind(path);
        case FileType.Spreadsheet:
        case FileType.Midi:
        case FileType.Other:
            return FileKind.Other;
    }
}

export const FileKindPolicy = {
    allows(kind: FileKind, target: LinkTargetType): boolean {
        return ALLOWED[kind].includes(target);
    },

    allowedKinds(target: LinkTargetType): FileKind[] {
        return FILE_KINDS.filter((kind) => ALLOWED[kind].includes(target));
    },

    guess(path: string, isDirectory: boolean): FileKind {
        return guess(path, isDirectory);
    },

    infer(path: string, isDirectory: boolean, target: LinkTargetType): FileKind {
        const kind = guess(path, isDirectory);
        return FileKindPolicy.allows(kind, target) ? kind : FileKind.Other;
    },

    isVersioned(kind: FileKind): boolean {
        return VERSIONED.includes(kind);
    },
};
