import { FileKind } from '../../Library/Domain/FileKind';
import type { CatalogueSong, ImportCatalogue } from '../../Library/Domain/SongFolderClassifier';
import { LinkTargetType } from '../../Library/Domain/LinkTarget';
import type { FileLink } from '../../Library/Domain/FileLink';
import type { LibraryRoot } from '../../Library/Domain/LibraryRoot';
import type { Song } from '../../Studio/Domain/Song';
import { LinkReader } from '../../Library/Application/LinkReader';

export const ImportCatalogues = {
    of(allSongs: readonly Song[], links: readonly FileLink[], libraryRoots: readonly LibraryRoot[]): ImportCatalogue {
        const roots = LinkReader.rootsById(libraryRoots);
        const folders = links.filter((link) => link.kind() === FileKind.Folder && link.target().type === LinkTargetType.Song);
        const withFolder = new Set(folders.map((link) => link.target().id));
        const songs: CatalogueSong[] = allSongs.map((song) => ({
            id: song.id(),
            title: song.title(),
            hasFolder: withFolder.has(song.id()),
        }));
        const byId = new Map(songs.map((song) => [song.id, song]));
        const folderOwners = new Map<string, CatalogueSong>();
        const linkedPaths = new Map<string, CatalogueSong>();
        for (const link of links.filter((candidate) => candidate.target().type === LinkTargetType.Song)) {
            const owner = byId.get(link.target().id);
            if (owner !== undefined) {
                const path = LinkReader.pathOf(link, roots);
                linkedPaths.set(path, owner);
                if (link.kind() === FileKind.Folder) {
                    folderOwners.set(path, owner);
                }
            }
        }
        return { songs, folderOwners, linkedPaths };
    },
};
