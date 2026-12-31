import { NotAPlayableFile } from '../../Domain/Exception/NotAPlayableFile';
import { PathNotFound } from '../../Domain/Exception/PathNotFound';
import type { FileLinkRepository } from '../../Domain/FileLinkRepository';
import { FileTypes } from '../../Domain/FileType';
import { LibraryPath } from '../../Domain/LibraryPath';
import type { LibraryRootRepository } from '../../Domain/LibraryRootRepository';
import type { Id } from '../../../Shared/Domain/Id';
import { LinkReader } from '../LinkReader';
import type { MediaSource } from '../MediaSource';

export interface LinkedMedia {
    readonly contentType: string;
    readonly size: number;
    open(start: number, end: number): ReadableStream<Uint8Array>;
}

export class OpenLinkedMediaHandler {
    constructor(
        private readonly links: FileLinkRepository,
        private readonly roots: LibraryRootRepository,
        private readonly media: MediaSource,
    ) {}

    async handle(id: Id<'FileLink'>): Promise<LinkedMedia> {
        const link = this.links.get(id);
        const path = LinkReader.pathOf(link, LinkReader.rootsById(this.roots.all()));
        const name = LibraryPath.baseName(path);
        const type = FileTypes.of(path, link.isDirectory());
        if ((!type.playable && !type.previewable) || type.contentType === null) {
            throw new NotAPlayableFile(name);
        }
        const file = await this.media.describe(path);
        if (file === null) {
            throw new PathNotFound(name);
        }
        return { contentType: type.contentType, size: file.size, open: (start, end) => file.open(start, end) };
    }
}
