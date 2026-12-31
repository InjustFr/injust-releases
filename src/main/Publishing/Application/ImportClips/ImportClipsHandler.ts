import type { ClipImportReportView } from '../../../../contract/views';
import { FileKind } from '../../../Library/Domain/FileKind';
import { FileType, FileTypes } from '../../../Library/Domain/FileType';
import { LinkTargetType } from '../../../Library/Domain/LinkTarget';
import type { PreferencesRepository } from '../../../Preferences/Domain/PreferencesRepository';
import type { ClipRepository } from '../../Domain/ClipRepository';
import type { ShootRepository } from '../../Domain/ShootRepository';
import { CatalogIndex } from '../CatalogIndex';
import type { CatalogReader } from '../CatalogReader';
import type { FileProbe } from '../../../Library/Application/FileProbe';
import type { LinkWriter, ResolvedLink } from '../../../Library/Application/LinkWriter';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { ClipFolderScanner } from '../ClipFolderScanner';
import { ClipImportTargets } from '../ClipImportTargets';
import type { ClipImportFile, ImportClips } from './ImportClips';

export class ImportClipsHandler {
    constructor(
        private readonly reader: CatalogReader,
        private readonly scanner: ClipFolderScanner,
        private readonly writer: LinkWriter,
        private readonly clips: ClipRepository,
        private readonly preferences: PreferencesRepository,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly today: Today,
        private readonly shoots: ShootRepository,
    ) {}

    async handle(command: ImportClips): Promise<ClipImportReportView> {
        const before = new CatalogIndex(this.reader.snapshot());
        const target = ClipImportTargets.resolve(before, command.target, this.today.date(), this.today.now());
        for (const file of command.files) {
            if (file.songId !== null) {
                before.song(file.songId);
            }
        }
        const backup = this.preferences.get().backup().folder;
        const scan = await this.scanner.scan(command.folder, backup === null ? [] : [backup]);
        const scanned = new Map(scan.files.map((file) => [file.relative, file]));
        const report: ClipImportReportView = { imported: 0, inLibrary: 0, skipped: [], linkIds: [] };
        const wanted: { file: ClipImportFile; found: ResolvedLink }[] = [];
        const seen = new Set<string>();
        for (const file of command.files) {
            const found = scanned.get(file.path);
            if (seen.has(file.path)) {
                continue;
            }
            seen.add(file.path);
            if (found === undefined) {
                const video = FileTypes.of(file.path, false).type === FileType.Video;
                report.skipped.push({ path: file.path, reason: video ? 'gone' : 'not_video' });
                continue;
            }
            const readable = await this.writer.readable(found.path);
            wanted.push({
                file,
                found: { request: { path: found.path, target: target.link, kind: FileKind.Visual, version: null }, file: readable },
            });
        }
        const folder = command.linkFolder && target.link.type !== LinkTargetType.Song ? await this.writer.readable(scan.folder) : null;
        const now = this.today.now();
        this.transaction.run(() => {
            if (target.created !== null) {
                this.shoots.add(target.created);
            }
            const index = new CatalogIndex(this.reader.snapshot());
            const existing = ClipImportTargets.clipsByPath(index);
            const fresh = wanted.filter(({ found }) => {
                if (existing.has(found.request.path)) {
                    report.inLibrary += 1;
                    return false;
                }
                return true;
            });
            for (const { file, found } of fresh) {
                const outcome = this.writer.write([found], now);
                const [link] = outcome.links;
                if (link === undefined) {
                    if (outcome.skipped[0]?.reason === 'already_linked') {
                        report.inLibrary += 1;
                    } else {
                        report.skipped.push({ path: file.path, reason: 'gone' });
                    }
                    continue;
                }
                report.imported += 1;
                report.linkIds.push(link.id());
                if (file.songId !== null || file.kind !== null) {
                    const clip = this.clips.of(link.id(), now);
                    clip.tag(file.songId, file.kind, now);
                    this.clips.save(clip);
                }
            }
            if (folder !== null && folder.isDirectory && ClipImportTargets.folderLink(index, target.link, folder.path) === null) {
                const outcome = this.writer.write(
                    [{ request: { path: folder.path, target: target.link, kind: FileKind.Folder, version: null }, file: folder }],
                    now,
                );
                report.linkIds.push(...outcome.links.map((link) => link.id()));
            }
            this.shoots.removeUnused();
        });
        this.probe.clear();
        return report;
    }
}
