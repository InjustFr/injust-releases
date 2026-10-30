import type { ClipImportPreviewView, ClipImportRowView, SongRefView } from '../../../../contract/views';
import { LibraryPath } from '../../../Domain/Library/LibraryPath';
import type { PreferencesRepository } from '../../../Domain/Preferences/PreferencesRepository';
import { ClipGuess } from '../../../Domain/Publishing/ClipGuess';
import { CLIP_IMPORT_PROBES } from '../../../Domain/Publishing/PublishingConstants';
import { CatalogIndex } from '../../Catalog/CatalogIndex';
import type { CatalogReader } from '../../CatalogReader';
import type { VideoHeaders } from '../../Library/VideoHeaders';
import type { Today } from '../../Today';
import type { ClipFolderScanner } from '../ClipFolderScanner';
import { ClipImportTargets } from '../ClipImportTargets';
import { probeView } from '../FootageViews';
import type { PreviewClipImport } from './PreviewClipImport';

const frenchOrder = (a: SongRefView, b: SongRefView): number => a.title.localeCompare(b.title, 'fr', { numeric: true });

export class PreviewClipImportHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly scanner: ClipFolderScanner,
        private readonly headers: VideoHeaders,
        private readonly preferences: PreferencesRepository,
        private readonly home: string,
        private readonly today: Today,
    ) {}

    async handle(command: PreviewClipImport): Promise<ClipImportPreviewView> {
        const index = new CatalogIndex(this.reader.snapshot());
        const target = ClipImportTargets.resolve(index, command.target, this.today.date(), this.today.now());
        const backup = this.preferences.get().backup().folder;
        const scan = await this.scanner.scan(command.folder, backup === null ? [] : [backup]);
        const existing = ClipImportTargets.clipsByPath(index);
        let probed = 0;
        const rows = await Promise.all(
            scan.files.map(async (file): Promise<ClipImportRowView> => {
                const known = existing.get(file.path) ?? null;
                const probe = known === null && probed++ < CLIP_IMPORT_PROBES ? probeView(await this.headers.video(file.path)) : null;
                const guess = known === null ? ClipGuess.guess(file.relative, target.songs) : { songId: null, kind: null };
                return {
                    path: file.relative,
                    folder: file.relative.includes('/') ? LibraryPath.parent(file.relative) : '',
                    size: file.size,
                    probe,
                    guess,
                    state: known === null ? 'new' : 'in_library',
                    inLibraryAs: known === null ? null : ClipImportTargets.inLibraryAs(index, known),
                };
            }),
        );
        const targetSongs = new Set<string>(target.songs.map((song) => song.id));
        const others = index
            .songs()
            .filter((song) => !targetSongs.has(song.id()) && !song.isShelved())
            .map((song) => ({ id: song.id(), title: song.title() }))
            .sort(frenchOrder);
        return {
            folder: scan.folder,
            displayFolder: LibraryPath.display(scan.folder, this.home),
            target: { type: command.target.type, id: command.target.id, label: target.label },
            songs: [...target.songs.map((song) => ({ id: song.id, title: song.title })), ...others],
            rows,
            truncated: scan.truncated,
            folderLinked: command.target.type === 'song' || ClipImportTargets.folderLink(index, target.link, scan.folder) !== null,
        };
    }
}
