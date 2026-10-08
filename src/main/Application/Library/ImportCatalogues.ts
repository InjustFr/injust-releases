import { FileKind } from '../../Domain/Library/FileKind';
import type { CatalogueSong, ImportCatalogue } from '../../Domain/Library/SongFolderClassifier';
import { LinkTargetType } from '../../Domain/Library/LinkTarget';
import type { CatalogSnapshot } from '../CatalogSnapshot';
import { LinkReader } from './LinkReader';

export const ImportCatalogues = {
    of(snapshot: CatalogSnapshot): ImportCatalogue {
        const roots = LinkReader.rootsById(snapshot.roots);
        const folders = snapshot.links.filter((link) => link.kind() === FileKind.Folder && link.target().type === LinkTargetType.Song);
        const withFolder = new Set(folders.map((link) => link.target().id));
        const songs: CatalogueSong[] = snapshot.songs.map((song) => ({
            id: song.id(),
            title: song.title(),
            hasFolder: withFolder.has(song.id()),
        }));
        const byId = new Map(songs.map((song) => [song.id, song]));
        const folderOwners = new Map<string, CatalogueSong>();
        const linkedPaths = new Map<string, CatalogueSong>();
        for (const link of snapshot.links.filter((candidate) => candidate.target().type === LinkTargetType.Song)) {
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
