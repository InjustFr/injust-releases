import type { FileLinkView } from '../../../contract/views';
import { KindNotAllowedHere } from '../../Domain/Library/Exception/KindNotAllowedHere';
import { FileLink } from '../../Domain/Library/FileLink';
import type { FileKind } from '../../Domain/Library/FileKind';
import { FileKindPolicy } from '../../Domain/Library/FileKindPolicy';
import type { FileLinkRepository } from '../../Domain/Library/FileLinkRepository';
import type { LibraryRootRepository } from '../../Domain/Library/LibraryRootRepository';
import { LinkLocation } from '../../Domain/Library/LinkLocation';
import type { LinkTarget } from '../../Domain/Library/LinkTarget';
import { MasterVersion } from '../../Domain/Library/MasterVersion';
import { newId } from '../../Domain/Shared/Id';
import type { Instant } from '../../Domain/Shared/Instant';
import type { Today } from '../Today';
import type { Transaction } from '../Transaction';
import type { FileProbe } from './FileProbe';
import type { FileSystem } from './FileSystem';
import { FileLinkViews } from './FileLinkViews';
import { LinkReader } from './LinkReader';
import { ReadablePaths, type ReadablePath } from './ReadablePath';
import type { LinkTargets } from './LinkTargets';

export type SkipReason = 'already_linked' | 'not_found';

export interface LinkRequest {
    readonly path: string;
    readonly target: LinkTarget;
    readonly kind: FileKind | null;
    readonly version: number | null | 'parse';
}

export interface LinkOutcome {
    readonly links: FileLink[];
    readonly skipped: { path: string; reason: SkipReason }[];
}

const targetKey = (target: LinkTarget): string => `${target.type}:${target.id}`;

export class LinkWriter {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly roots: LibraryRootRepository,
        private readonly targets: LinkTargets,
        private readonly fileSystem: FileSystem,
        private readonly probe: FileProbe,
        private readonly reader: LinkReader,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    async link(requests: readonly LinkRequest[]): Promise<LinkOutcome> {
        for (const request of requests) {
            if (request.kind !== null && !FileKindPolicy.allows(request.kind, request.target.type)) {
                throw new KindNotAllowedHere(request.kind, request.target.type);
            }
        }
        const found = await Promise.all(
            requests.map(async (request) => ({ request, file: await ReadablePaths.read(this.fileSystem, request.path) })),
        );
        const now = this.today.now();
        const outcome = this.transaction.run((): LinkOutcome => {
            const roots = this.roots.all();
            const taken = new Map<string, Set<string>>();
            const created: FileLink[] = [];
            const skipped: LinkOutcome['skipped'] = [];
            for (const { request, file } of found) {
                if (file === null) {
                    skipped.push({ path: request.path, reason: 'not_found' });
                    continue;
                }
                const locations = this.taken(taken, request.target);
                const location = LinkLocation.of(file.path, roots);
                const key = LinkLocation.key(location);
                if (locations.has(key)) {
                    skipped.push({ path: file.path, reason: 'already_linked' });
                    continue;
                }
                const link = this.create(request, file, location, now);
                this.links.add(link);
                locations.add(key);
                created.push(link);
            }
            return { links: created, skipped };
        });
        this.probe.clear();
        return outcome;
    }

    async views(links: readonly FileLink[]): Promise<FileLinkView[]> {
        const readings = await this.reader.read(links, LinkReader.rootsById(this.roots.all()));
        return FileLinkViews.list(links, readings, this.reader.home);
    }

    private taken(taken: Map<string, Set<string>>, target: LinkTarget): Set<string> {
        const key = targetKey(target);
        let locations = taken.get(key);
        if (locations === undefined) {
            this.targets.ensureExists(target);
            locations = new Set(this.links.ofTarget(target).map((link) => LinkLocation.key(link.location())));
            taken.set(key, locations);
        }
        return locations;
    }

    private create(request: LinkRequest, file: ReadablePath, location: LinkLocation, now: Instant): FileLink {
        const kind = request.kind ?? FileKindPolicy.infer(file.path, file.isDirectory, request.target.type);
        const version =
            request.version === 'parse' ? (FileKindPolicy.isVersioned(kind) ? MasterVersion.parse(file.name) : null) : request.version;
        return FileLink.create(newId<'FileLink'>(), location, file.isDirectory, kind, request.target, version, now);
    }
}
