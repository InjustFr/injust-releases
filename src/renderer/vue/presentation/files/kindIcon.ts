import type { Component } from 'vue';
import {
    AudioLines,
    Disc3,
    File,
    Film,
    FileQuestionMark,
    FileText,
    Folder,
    Image,
    Layers,
    Mic,
    NotebookText,
    Piano,
    Sheet,
    SlidersVertical,
} from '@lucide/vue';
import type { FileKind, FileType } from '../../../../contract/views';

const BY_KIND: Record<FileKind, Component> = {
    folder: Folder,
    logic_project: SlidersVertical,
    voice_memo: Mic,
    demo: AudioLines,
    mix: AudioLines,
    master: Disc3,
    stems: Layers,
    artwork: Image,
    visual: Image,
    lyrics: FileText,
    notes: NotebookText,
    other: File,
};

export function kindIcon(file: { kind: FileKind; fileType: FileType; missing: boolean }): Component {
    if (file.missing) {
        return FileQuestionMark;
    }
    if (file.fileType === 'video') {
        return Film;
    }
    if (file.kind === 'other' && file.fileType === 'spreadsheet') {
        return Sheet;
    }
    if (file.kind === 'other' && file.fileType === 'midi') {
        return Piano;
    }
    return BY_KIND[file.kind];
}
