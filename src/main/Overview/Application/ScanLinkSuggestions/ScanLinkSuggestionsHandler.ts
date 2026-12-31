import type { LinkSuggestionView, LinkSuggestionsView } from '../../../../contract/views';
import { LibraryPath } from '../../../Library/Domain/LibraryPath';
import type { LibraryRootRepository } from '../../../Library/Domain/LibraryRootRepository';
import { LinkSuggester, type Suggestion } from '../../../Library/Domain/LinkSuggester';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import type { Id } from '../../../Shared/Domain/Id';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { FileProbe } from '../../../Library/Application/FileProbe';
import type { FolderWalker } from '../../../Library/Application/FolderWalker';
import { LibraryViews } from '../../../Library/Application/LibraryViews';
import { LinkReader } from '../../../Library/Application/LinkReader';

export const SUGGEST_MAX_DEPTH = 4;
export const SUGGEST_MAX_ENTRIES = 50_000;

const REASON_ORDER = ['release_folder', 'artwork_name', 'image_in_release_folder', 'master_name'];

const order = (a: Suggestion, b: Suggestion): number =>
    a.target.type.localeCompare(b.target.type) ||
    a.target.title.localeCompare(b.target.title, 'fr', { numeric: true }) ||
    REASON_ORDER.indexOf(a.reason) - REASON_ORDER.indexOf(b.reason) ||
    (b.version ?? 0) - (a.version ?? 0) ||
    a.path.localeCompare(b.path, 'fr', { numeric: true });

export class ScanLinkSuggestionsHandler {
    constructor(
        private readonly roots: LibraryRootRepository,
        private readonly catalog: CatalogReader,
        private readonly walker: FolderWalker,
        private readonly reader: LinkReader,
        private readonly probe: FileProbe,
        private readonly preferences: PreferencesRepository,
    ) {}

    async handle(rootId: Id<'LibraryRoot'>): Promise<LinkSuggestionsView> {
        const root = this.roots.get(rootId);
        const snapshot = this.catalog.snapshot();
        const rootMap = LinkReader.rootsById(snapshot.roots);
        const backup = this.preferences.get().backup().folder;
        const walk = await this.walker.walk(root.path(), {
            maxDepth: SUGGEST_MAX_DEPTH,
            maxEntries: SUGGEST_MAX_ENTRIES,
            skipped: backup === null ? [] : [backup],
        });
        const linked = new Set(
            snapshot.links.map((link) => LinkSuggester.linkedKey(link.target().type, link.target().id, LinkReader.pathOf(link, rootMap))),
        );
        const suggestions = LinkSuggester.suggest(
            walk.entries,
            {
                releases: snapshot.releases.map((release) => ({ id: release.id(), title: release.title() })),
                songs: snapshot.songs.map((song) => ({ id: song.id(), title: song.title() })),
            },
            linked,
        ).sort(order);
        const under = snapshot.links.filter((link) => link.rootId() === root.id());
        const readings = await this.reader.read(under, rootMap);
        const facts = await this.probe.facts(root.path());
        return {
            root: LibraryViews.root(root, facts.exists && facts.isDirectory, under, readings, this.reader.home),
            suggestions: suggestions.map((suggestion): LinkSuggestionView => ({
                key: `${suggestion.target.type}:${suggestion.target.id}:${suggestion.path}`,
                path: suggestion.path,
                displayPath: LibraryPath.display(suggestion.path, this.reader.home),
                kind: suggestion.kind,
                version: suggestion.version,
                target: { ...suggestion.target },
                reason: suggestion.reason,
            })),
            truncated: walk.truncated,
        };
    }
}
