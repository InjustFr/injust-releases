import type { FileLink } from '../../Domain/Library/FileLink';
import { FileType, FileTypes, type FileTypeFacts } from '../../Domain/Library/FileType';
import type { LibraryRoot } from '../../Domain/Library/LibraryRoot';
import { LinkLocation } from '../../Domain/Library/LinkLocation';
import type { Id } from '../../Domain/Shared/Id';
import type { UrlSchemes } from '../UrlSchemes';
import type { FileProbe, ProbeFacts } from './FileProbe';

export type OpensWith = 'default' | 'obsidian' | 'logic';

export interface LinkReading {
    readonly link: FileLink;
    readonly path: string;
    readonly root: LibraryRoot | null;
    readonly facts: ProbeFacts;
    readonly type: FileTypeFacts;
    readonly opensWith: OpensWith;
}

export type LinkReadings = ReadonlyMap<Id<'FileLink'>, LinkReading>;

export const OBSIDIAN_SCHEME = 'obsidian';

export class LinkReader {
    constructor(
        private readonly probe: FileProbe,
        private readonly urlSchemes: UrlSchemes,
        readonly home: string,
    ) {}

    static rootsById(roots: readonly LibraryRoot[]): ReadonlyMap<string, LibraryRoot> {
        return new Map(roots.map((root) => [root.id(), root]));
    }

    static pathOf(link: FileLink, roots: ReadonlyMap<string, LibraryRoot>): string {
        return LinkLocation.resolve(link.location(), roots);
    }

    async read(links: readonly FileLink[], roots: ReadonlyMap<string, LibraryRoot>): Promise<Map<Id<'FileLink'>, LinkReading>> {
        const readings = await Promise.all(links.map((link) => this.readOne(link, roots)));
        return new Map(readings.map((reading) => [reading.link.id(), reading]));
    }

    async missing(links: readonly FileLink[], roots: ReadonlyMap<string, LibraryRoot>): Promise<ReadonlySet<Id<'FileLink'>>> {
        const readings = await this.read(links, roots);
        return new Set([...readings.values()].filter((reading) => !reading.facts.exists).map((reading) => reading.link.id()));
    }

    async readOne(link: FileLink, roots: ReadonlyMap<string, LibraryRoot>): Promise<LinkReading> {
        const path = LinkReader.pathOf(link, roots);
        const rootId = link.rootId();
        const facts = await this.probe.facts(path);
        const type = FileTypes.of(path, facts.exists ? facts.isDirectory : link.isDirectory());
        return {
            link,
            path,
            root: rootId === null ? null : (roots.get(rootId) ?? null),
            facts,
            type,
            opensWith: await this.opensWith(path, type),
        };
    }

    private async opensWith(path: string, type: FileTypeFacts): Promise<OpensWith> {
        if (type.type === FileType.LogicProject) {
            return 'logic';
        }
        if (type.type === FileType.Markdown && this.urlSchemes.canOpen(OBSIDIAN_SCHEME) && (await this.probe.inVault(path))) {
            return 'obsidian';
        }
        return 'default';
    }
}
