import type { RowMenuId } from '../../../../contract/channels';
import type { FileLinkView } from '../../../../contract/views';
import { isVersioned } from './kinds';

export type FilePrimary = 'play' | 'open-default' | 'open-logic' | 'open-obsidian' | 'open' | 'show-in-finder' | 'locate';

export type FileState = 'ok' | 'missing' | 'playing' | 'loading';

export type FileFacts = Pick<
    FileLinkView,
    'name' | 'kind' | 'fileType' | 'playable' | 'previewable' | 'openable' | 'opensWith' | 'missing' | 'final' | 'target' | 'root'
>;

const NO_PREVIEW_TYPES: Record<string, string> = {
    xcf: 'gimp',
    raw: 'raw',
    rw2: 'raw',
    cr2: 'raw',
    cr3: 'raw',
    nef: 'raw',
    arw: 'raw',
    dng: 'raw',
    orf: 'raw',
    raf: 'raw',
    psd: 'psd',
    tif: 'tiff',
    tiff: 'tiff',
    heic: 'heic',
    heif: 'heic',
};

export function extensionOf(name: string): string {
    const dot = name.lastIndexOf('.');
    return dot <= 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export function primaryAction(file: FileFacts): FilePrimary {
    if (file.missing) {
        return 'locate';
    }
    switch (file.fileType) {
        case 'audio':
            return file.playable ? 'play' : 'open-default';
        case 'logic_project':
            return file.openable ? 'open-logic' : 'show-in-finder';
        case 'folder':
        case 'image':
            return 'show-in-finder';
        case 'image_other':
        case 'video':
            return file.openable ? 'open-default' : 'show-in-finder';
        case 'markdown':
            return !file.openable ? 'show-in-finder' : file.opensWith === 'obsidian' ? 'open-obsidian' : 'open';
        case 'document':
        case 'spreadsheet':
        case 'midi':
        case 'other':
            return file.openable ? 'open' : 'show-in-finder';
    }
}

export function openLabelKey(file: Pick<FileFacts, 'opensWith' | 'fileType' | 'playable'>): string {
    if (file.opensWith === 'logic') {
        return 'common.openLogic';
    }
    if (file.opensWith === 'obsidian') {
        return 'common.openObsidian';
    }
    return (file.fileType === 'audio' && !file.playable) || file.fileType === 'image_other' || file.fileType === 'video'
        ? 'common.openDefault'
        : 'common.open';
}

export type FileNote = { key: 'files.aiff' | 'files.caf' } | { key: 'files.noPreview'; type: string } | null;

export function fileNote(file: FileFacts): FileNote {
    const extension = extensionOf(file.name);
    if (file.fileType === 'audio' && !file.playable) {
        if (extension === 'aif' || extension === 'aiff') {
            return { key: 'files.aiff' };
        }
        if (extension === 'caf') {
            return { key: 'files.caf' };
        }
    }
    if (file.fileType === 'image_other') {
        return { key: 'files.noPreview', type: NO_PREVIEW_TYPES[extension] ?? 'raw' };
    }
    if (file.fileType === 'video') {
        return { key: 'files.noPreview', type: 'video' };
    }
    return null;
}

export function fileMenu(file: FileFacts): RowMenuId[] {
    const ids: RowMenuId[] = [];
    if (file.missing) {
        ids.push('locate');
    }
    if (!file.missing && file.fileType === 'audio' && file.playable) {
        ids.push('play', 'play-as-b');
        if (file.kind === 'master') {
            ids.push('compare');
        }
    }
    if (!file.missing && file.openable) {
        ids.push('open-file');
    }
    if (!file.missing) {
        ids.push('show-in-finder');
    }
    ids.push('copy-path');
    if (file.kind === 'master' && !file.final && file.target.type === 'song') {
        ids.push('mark-final');
    }
    if (!file.missing && file.previewable && file.target.type === 'release') {
        ids.push('use-as-artwork');
    }
    if (file.target.type === 'song') {
        ids.push('attach-stage');
    } else if (file.target.type === 'stage') {
        ids.push('attach-song');
    }
    ids.push('change-kind', 'rename');
    if (isVersioned(file.kind)) {
        ids.push('set-version');
    }
    if (file.root === null) {
        ids.push('add-folder-to-library');
    }
    ids.push('separator', 'unlink');
    return ids;
}

export type FileLead = 'disc' | 'preview' | 'tile';

export function leadOf(file: Pick<FileFacts, 'missing' | 'playable' | 'previewable'>): FileLead {
    if (file.playable) {
        return 'disc';
    }
    return file.previewable && !file.missing ? 'preview' : 'tile';
}

export function fileStateOf(file: Pick<FileFacts, 'missing'>, playing: boolean, loading: boolean): FileState {
    if (file.missing) {
        return 'missing';
    }
    if (loading) {
        return 'loading';
    }
    return playing ? 'playing' : 'ok';
}

export function middleTruncate(text: string, max: number): string {
    const characters = Array.from(text);
    if (characters.length <= max) {
        return text;
    }
    const keep = max - 1;
    const head = Math.ceil(keep / 2);
    return `${characters.slice(0, head).join('')}…${characters.slice(characters.length - (keep - head)).join('')}`;
}

export function crumbs(file: Pick<FileLinkView, 'root' | 'relativePath' | 'displayPath'>): string[] {
    if (file.root !== null && file.relativePath !== null) {
        return [file.root.name, ...file.relativePath.split('/').filter((part) => part !== '')];
    }
    return file.displayPath.split('/').filter((part) => part !== '');
}

export type LinkTitle = { key: string; n: number } | string;

export function linkTitle(file: Pick<FileLinkView, 'label' | 'kind' | 'version' | 'name'>): LinkTitle {
    if (file.label !== null) {
        return file.label;
    }
    if (file.version !== null && isVersioned(file.kind)) {
        return { key: `files.label.${file.kind}`, n: file.version };
    }
    return file.name;
}
