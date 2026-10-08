import type { LibraryRootView, LibraryView } from '../../../contract/views';
import type { FileLink } from '../../Domain/Library/FileLink';
import { LibraryPath } from '../../Domain/Library/LibraryPath';
import type { LibraryRoot } from '../../Domain/Library/LibraryRoot';
import type { LinkReadings } from './LinkReader';

export interface SuggestedRoot {
    readonly name: string;
    readonly path: string;
}

const missingAmong = (links: readonly FileLink[], readings: LinkReadings): number =>
    links.filter((link) => readings.get(link.id())?.facts.exists !== true).length;

export const LibraryViews = {
    root(root: LibraryRoot, exists: boolean, links: readonly FileLink[], readings: LinkReadings, home: string): LibraryRootView {
        return {
            id: root.id(),
            name: root.name(),
            path: root.path(),
            displayPath: LibraryPath.display(root.path(), home),
            exists,
            linkCount: links.length,
            missingCount: missingAmong(links, readings),
        };
    },

    library(
        roots: readonly LibraryRootView[],
        suggested: readonly SuggestedRoot[],
        outside: readonly FileLink[],
        readings: LinkReadings,
        home: string,
    ): LibraryView {
        return {
            roots: [...roots],
            suggestedRoots: suggested.map((root) => ({
                name: root.name,
                path: root.path,
                displayPath: LibraryPath.display(root.path, home),
            })),
            outsideRoots: { count: outside.length, missing: missingAmong(outside, readings) },
        };
    },
};
