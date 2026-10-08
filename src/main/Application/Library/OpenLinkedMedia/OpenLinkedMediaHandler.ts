import { NotAPlayableFile } from '../../../Domain/Library/Exception/NotAPlayableFile';
import { PathNotFound } from '../../../Domain/Library/Exception/PathNotFound';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { FileTypes } from '../../../Domain/Library/FileType';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import type { Id } from '../../../Domain/Shared/Id';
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
