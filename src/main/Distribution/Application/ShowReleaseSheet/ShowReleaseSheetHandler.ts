import type { ReleaseSheetView } from '../../../../contract/views';
import type { Release } from '../../../Catalog/Domain/Release';
import { ReleaseSheet } from '../../Domain/ReleaseSheet';
import type { SheetAudio, SheetFile, SheetImage } from '../../Domain/SheetFile';
import type { FileLink } from '../../../Library/Domain/FileLink';
import { FileKind } from '../../../Library/Domain/FileKind';
import { LibraryPath } from '../../../Library/Domain/LibraryPath';
import type { AudioHeader, ImageHeader } from '../../../Library/Domain/MediaHeader';
import type { Day } from '../../../Shared/Domain/Day';
import type { Id } from '../../../Shared/Domain/Id';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { LinkReader } from '../../../Library/Application/LinkReader';
import type { MediaHeaders } from '../../../Library/Application/MediaHeaders';
import type { Today } from '../../../Shared/Application/Today';
import { ReleaseSheetViews } from '../ReleaseSheetViews';

interface Probed<T> {
    readonly name: string;
    readonly present: boolean;
    readonly header: T | null;
}

export class ShowReleaseSheetHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly links: LinkReader,
        private readonly headers: MediaHeaders,
        private readonly today: Today,
    ) {}

    async handle(releaseId: Id<'Release'>): Promise<ReleaseSheetView> {
        return ReleaseSheetViews.view(await this.sheet(releaseId), this.today.date());
    }

    async sheet(releaseId: Id<'Release'>): Promise<ReleaseSheet> {
        const index = new CatalogIndex(this.reader.snapshot());
        return this.sheetIn(index, index.release(releaseId), this.today.date());
    }

    async sheetIn(index: CatalogIndex, release: Release, today: Day): Promise<ReleaseSheet> {
        const songs = index.songsOf(release);
        const cover = await this.cover(index, release);
        const masters = new Map<string, SheetAudio>();
        const lyricsFiles = new Map<string, SheetFile[]>();
        for (const song of songs) {
            const masterId = song.finalMasterLinkId();
            const master = masterId === null ? null : index.link(masterId);
            if (master !== null) {
                masters.set(song.id(), await this.probe(index, master, (path) => this.headers.audio(path)));
            }
            const lyrics = index.songLinks(song).filter((link) => link.kind() === FileKind.Lyrics && !link.isDirectory());
            lyricsFiles.set(song.id(), await Promise.all(lyrics.map((link) => this.file(index, link))));
        }
        return ReleaseSheet.of(ReleaseSheetViews.input(index, release, today, { cover, masters, lyricsFiles }));
    }

    private async cover(index: CatalogIndex, release: Release): Promise<SheetImage | null> {
        const id = release.coverLinkId();
        const link = id === null ? null : index.link(id);
        return link === null ? null : this.probe(index, link, (path) => this.headers.image(path));
    }

    private async file(index: CatalogIndex, link: FileLink): Promise<SheetFile> {
        const reading = await this.links.readOne(link, index.rootMap());
        return { name: LibraryPath.baseName(reading.path), present: reading.facts.exists && !reading.facts.isDirectory };
    }

    private async probe<T extends ImageHeader | AudioHeader>(
        index: CatalogIndex,
        link: FileLink,
        read: (path: string) => Promise<T | null>,
    ): Promise<Probed<T>> {
        const reading = await this.links.readOne(link, index.rootMap());
        const present = reading.facts.exists && !reading.facts.isDirectory;
        return { name: LibraryPath.baseName(reading.path), present, header: present ? await read(reading.path) : null };
    }
}
