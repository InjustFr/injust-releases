import type { FileLinkView } from '../../../contract/views';
import type { FileLink } from '../../Domain/Library/FileLink';
import { FileKind } from '../../Domain/Library/FileKind';
import { LibraryPath } from '../../Domain/Library/LibraryPath';
import type { LinkReading, LinkReadings } from './LinkReader';

const byAddedAt = (a: FileLink, b: FileLink): number =>
    a.addedAt().epochMs() - b.addedAt().epochMs() || (a.id() < b.id() ? -1 : a.id() > b.id() ? 1 : 0);

const byVersion = (a: FileLink, b: FileLink): number =>
    (b.version() ?? 0) - (a.version() ?? 0) || b.addedAt().epochMs() - a.addedAt().epochMs() || (a.id() < b.id() ? 1 : -1);

function views(links: readonly FileLink[], readings: LinkReadings, home: string, finalId: string | null): FileLinkView[] {
    return links.flatMap((link) => {
        const reading = readings.get(link.id());
        return reading === undefined ? [] : [FileLinkViews.view(reading, home, finalId)];
    });
}

export const FileLinkViews = {
    view(reading: LinkReading, home: string, finalId: string | null = null): FileLinkView {
        const { link, path, root, facts, type } = reading;
        const location = link.location();
        return {
            id: link.id(),
            kind: link.kind(),
            fileType: type.type,
            name: LibraryPath.baseName(path),
            label: link.label(),
            version: link.version(),
            displayPath: LibraryPath.display(path, home),
            absolutePath: path,
            root: root === null ? null : { id: root.id(), name: root.name() },
            relativePath: location.kind === 'rooted' ? location.relativePath : null,
            isDirectory: link.isDirectory(),
            missing: !facts.exists,
            sizeBytes: facts.exists && !facts.isDirectory ? facts.sizeBytes : null,
            modifiedAt: facts.modifiedAt?.toString() ?? null,
            playable: type.playable,
            previewable: type.previewable,
            openable: type.openable,
            opensWith: reading.opensWith,
            final: finalId !== null && finalId === link.id(),
            target: { type: link.target().type, id: link.target().id },
            addedAt: link.addedAt().toString(),
        };
    },

    list(links: readonly FileLink[], readings: LinkReadings, home: string, finalId: string | null = null): FileLinkView[] {
        return views([...links].sort(byAddedAt), readings, home, finalId);
    },

    masters(links: readonly FileLink[], readings: LinkReadings, home: string, finalId: string | null): FileLinkView[] {
        return views([...links].sort(byVersion), readings, home, finalId);
    },

    isMaster(link: FileLink): boolean {
        return link.kind() === FileKind.Master;
    },
};
