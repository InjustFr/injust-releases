import { LibraryPath } from './LibraryPath';

export const FileType = {
    Folder: 'folder',
    LogicProject: 'logic_project',
    Audio: 'audio',
    Image: 'image',
    ImageOther: 'image_other',
    Video: 'video',
    Markdown: 'markdown',
    Document: 'document',
    Spreadsheet: 'spreadsheet',
    Midi: 'midi',
    Other: 'other',
} as const;
export type FileType = (typeof FileType)[keyof typeof FileType];

export interface FileTypeFacts {
    readonly type: FileType;
    readonly playable: boolean;
    readonly previewable: boolean;
    readonly openable: boolean;
    readonly contentType: string | null;
}

const CODE_PACKAGES: ReadonlySet<string> = new Set([
    'app',
    'bundle',
    'framework',
    'plugin',
    'component',
    'vst',
    'vst3',
    'kext',
    'pkg',
    'mpkg',
    'prefpane',
    'workflow',
    'action',
    'saver',
    'appex',
    'xpc',
]);

const PLAYABLE_AUDIO: Readonly<Record<string, string>> = {
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    flac: 'audio/flac',
    ogg: 'audio/ogg',
    opus: 'audio/ogg',
};

const PREVIEWABLE_IMAGES: Readonly<Record<string, string>> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
};

const OPENABLE_TYPES: Readonly<Record<string, FileType>> = {
    aif: FileType.Audio,
    aiff: FileType.Audio,
    aifc: FileType.Audio,
    caf: FileType.Audio,
    xcf: FileType.ImageOther,
    psd: FileType.ImageOther,
    tif: FileType.ImageOther,
    tiff: FileType.ImageOther,
    heic: FileType.ImageOther,
    rw2: FileType.ImageOther,
    dng: FileType.ImageOther,
    cr2: FileType.ImageOther,
    cr3: FileType.ImageOther,
    nef: FileType.ImageOther,
    arw: FileType.ImageOther,
    raf: FileType.ImageOther,
    orf: FileType.ImageOther,
    mp4: FileType.Video,
    mov: FileType.Video,
    m4v: FileType.Video,
    md: FileType.Markdown,
    docx: FileType.Document,
    doc: FileType.Document,
    pages: FileType.Document,
    rtf: FileType.Document,
    txt: FileType.Document,
    pdf: FileType.Document,
    odt: FileType.Document,
    xlsx: FileType.Spreadsheet,
    xls: FileType.Spreadsheet,
    numbers: FileType.Spreadsheet,
    csv: FileType.Spreadsheet,
    ods: FileType.Spreadsheet,
    mid: FileType.Midi,
    midi: FileType.Midi,
};

const facts = (type: FileType, flags: Partial<Omit<FileTypeFacts, 'type'>> = {}): FileTypeFacts => ({
    type,
    playable: flags.playable ?? false,
    previewable: flags.previewable ?? false,
    openable: flags.openable ?? true,
    contentType: flags.contentType ?? null,
});

const OTHER_PACKAGES: ReadonlySet<string> = new Set(['logicx', 'band', 'pages', 'numbers', 'key', 'rtfd', 'photoslibrary', 'musiclibrary']);

export const FileTypes = {
    isPackage(name: string): boolean {
        const extension = LibraryPath.extension(name);
        return CODE_PACKAGES.has(extension) || OTHER_PACKAGES.has(extension);
    },

    of(path: string, isDirectory: boolean): FileTypeFacts {
        const extension = LibraryPath.extension(path);
        if (isDirectory) {
            if (extension === 'logicx') {
                return facts(FileType.LogicProject);
            }
            return CODE_PACKAGES.has(extension) ? facts(FileType.Other, { openable: false }) : facts(FileType.Folder);
        }
        const audio = PLAYABLE_AUDIO[extension];
        if (audio !== undefined) {
            return facts(FileType.Audio, { playable: true, contentType: audio });
        }
        const image = PREVIEWABLE_IMAGES[extension];
        if (image !== undefined) {
            return facts(FileType.Image, { previewable: true, contentType: image });
        }
        const openable = OPENABLE_TYPES[extension];
        return openable === undefined ? facts(FileType.Other, { openable: false }) : facts(openable);
    },
};
