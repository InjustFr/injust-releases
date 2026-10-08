import { FolderTitle } from './FolderTitle';

export const ImportClassification = {
    Song: 'song',
    Matched: 'matched',
    AlreadyImported: 'already_imported',
    Variant: 'variant',
    Collection: 'collection',
    Empty: 'empty',
    Unreadable: 'unreadable',
} as const;
export type ImportClassification = (typeof ImportClassification)[keyof typeof ImportClassification];

export interface SongFolderScan {
    readonly name: string;
    readonly path: string;
    readonly readable: boolean;
    readonly hasProject: boolean;
    readonly hasMarker: boolean;
    readonly hasAudio: boolean;
    readonly songFolders: number;
    readonly projectPath: string | null;
}

export interface CatalogueSong {
    readonly id: string;
    readonly title: string;
    readonly hasFolder: boolean;
}

export interface ImportCatalogue {
    readonly songs: readonly CatalogueSong[];
    readonly folderOwners: ReadonlyMap<string, CatalogueSong>;
    readonly linkedPaths: ReadonlyMap<string, CatalogueSong>;
}

export interface FolderClassification {
    readonly classification: ImportClassification;
    readonly song: CatalogueSong | null;
    readonly variantOf: string | null;
}

const isSongFolder = (scan: SongFolderScan): boolean => scan.readable && (scan.hasProject || scan.hasMarker || scan.hasAudio);

const SUFFIX_SEPARATOR = ' - ';

function variantBase(scan: SongFolderScan, siblings: readonly SongFolderScan[], catalogue: ImportCatalogue): SongFolderScan | null {
    const name = scan.name.normalize('NFC').toLowerCase();
    let best: SongFolderScan | null = null;
    for (const sibling of siblings) {
        if (sibling.path === scan.path || (!isSongFolder(sibling) && !catalogue.folderOwners.has(sibling.path))) {
            continue;
        }
        const prefix = `${sibling.name.normalize('NFC').toLowerCase()}${SUFFIX_SEPARATOR}`;
        if (name.startsWith(prefix) && name.length > prefix.length && (best === null || sibling.name.length > best.name.length)) {
            best = sibling;
        }
    }
    return best;
}

const result = (
    classification: ImportClassification,
    song: CatalogueSong | null = null,
    variantOf: string | null = null,
): FolderClassification => ({
    classification,
    song,
    variantOf,
});

export const SongFolderClassifier = {
    isSongFolder,

    classify(scan: SongFolderScan, siblings: readonly SongFolderScan[], catalogue: ImportCatalogue): FolderClassification {
        if (!scan.readable) {
            return result(ImportClassification.Unreadable);
        }
        const owner = catalogue.folderOwners.get(scan.path);
        if (owner !== undefined) {
            return result(ImportClassification.AlreadyImported, owner);
        }
        const key = FolderTitle.key(FolderTitle.of(scan.name));
        const matched = catalogue.songs.find((song) => !song.hasFolder && key !== '' && FolderTitle.key(song.title) === key);
        if (matched !== undefined) {
            return result(ImportClassification.Matched, matched);
        }
        const base = variantBase(scan, siblings, catalogue);
        if (base !== null) {
            const linked = scan.projectPath === null ? undefined : catalogue.linkedPaths.get(scan.projectPath);
            return linked === undefined
                ? result(ImportClassification.Variant, catalogue.folderOwners.get(base.path) ?? null, base.name)
                : result(ImportClassification.AlreadyImported, linked, base.name);
        }
        if (isSongFolder(scan)) {
            return result(ImportClassification.Song);
        }
        return result(scan.songFolders > 0 ? ImportClassification.Collection : ImportClassification.Empty);
    },

    selectedByDefault(classification: ImportClassification): boolean {
        return (
            classification === ImportClassification.Song ||
            classification === ImportClassification.Matched ||
            classification === ImportClassification.Variant
        );
    },
};
