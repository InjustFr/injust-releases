import { FileKind } from './FileKind';
import { FileKindPolicy } from './FileKindPolicy';
import { FileType, FileTypes } from './FileType';
import { FolderTitle } from './FolderTitle';
import { LibraryPath } from './LibraryPath';
import { LinkTargetType } from './LinkTarget';
import { MasterVersion } from './MasterVersion';

export const SuggestionReason = {
    ReleaseFolder: 'release_folder',
    MasterName: 'master_name',
    ArtworkName: 'artwork_name',
    ImageInReleaseFolder: 'image_in_release_folder',
} as const;
export type SuggestionReason = (typeof SuggestionReason)[keyof typeof SuggestionReason];

export type SuggestionTargetType = typeof LinkTargetType.Song | typeof LinkTargetType.Release;

export interface WalkedEntry {
    readonly path: string;
    readonly name: string;
    readonly isDirectory: boolean;
}

export interface SuggestionCatalogue {
    readonly releases: readonly { id: string; title: string }[];
    readonly songs: readonly { id: string; title: string }[];
}

export interface Suggestion {
    readonly path: string;
    readonly kind: FileKind;
    readonly version: number | null;
    readonly target: { readonly type: SuggestionTargetType; readonly id: string; readonly title: string };
    readonly reason: SuggestionReason;
}

const RELEASE_WORD = 'release';
const MASTER = /master/iu;

export const LinkSuggester = {
    linkedKey(type: string, id: string, path: string): string {
        return `${type}\u0000${id}\u0000${path}`;
    },

    suggest(entries: readonly WalkedEntry[], catalogue: SuggestionCatalogue, linked: ReadonlySet<string>): Suggestion[] {
        const suggestions: Suggestion[] = [];
        const releaseFolders: { path: string; release: { id: string; title: string } }[] = [];
        const releases = catalogue.releases.map((release) => ({ release, words: FolderTitle.words(release.title) }));
        const songs = catalogue.songs
            .map((song) => ({ song, words: FolderTitle.words(song.title) }))
            .filter((candidate) => candidate.words.length > 0)
            .sort((a, b) => b.words.length - a.words.length);
        const add = (suggestion: Suggestion): void => {
            if (!linked.has(LinkSuggester.linkedKey(suggestion.target.type, suggestion.target.id, suggestion.path))) {
                suggestions.push(suggestion);
            }
        };

        for (const entry of entries.filter((candidate) => candidate.isDirectory)) {
            const words = FolderTitle.words(entry.name);
            const named = words.at(-1) === RELEASE_WORD ? words.slice(0, -1) : words;
            for (const { release, words: title } of releases) {
                const same = (candidate: readonly string[]): boolean =>
                    title.length > 0 && candidate.length === title.length && FolderTitle.startsWith(candidate, title);
                if (same(words) || same(named)) {
                    releaseFolders.push({ path: entry.path, release });
                    add({
                        path: entry.path,
                        kind: FileKind.Folder,
                        version: null,
                        target: { type: LinkTargetType.Release, id: release.id, title: release.title },
                        reason: SuggestionReason.ReleaseFolder,
                    });
                }
            }
        }

        for (const entry of entries.filter((candidate) => !candidate.isDirectory)) {
            const type = FileTypes.of(entry.path, false).type;
            if (type === FileType.Image || type === FileType.ImageOther) {
                const kind = FileKindPolicy.guess(entry.path, false);
                for (const folder of releaseFolders.filter((candidate) => LibraryPath.isInside(entry.path, candidate.path))) {
                    add({
                        path: entry.path,
                        kind,
                        version: null,
                        target: { type: LinkTargetType.Release, id: folder.release.id, title: folder.release.title },
                        reason: kind === FileKind.Artwork ? SuggestionReason.ArtworkName : SuggestionReason.ImageInReleaseFolder,
                    });
                }
            }
            if (type === FileType.Audio && MASTER.test(entry.name)) {
                const words = FolderTitle.words(LibraryPath.stem(entry.name));
                const match = songs.find((candidate) => FolderTitle.startsWith(words, candidate.words));
                if (match !== undefined) {
                    add({
                        path: entry.path,
                        kind: FileKind.Master,
                        version: MasterVersion.parse(entry.name),
                        target: { type: LinkTargetType.Song, id: match.song.id, title: match.song.title },
                        reason: SuggestionReason.MasterName,
                    });
                }
            }
        }
        return suggestions;
    },
};
