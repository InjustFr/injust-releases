import type { ImportReportView } from '../../../../contract/views';
import { FileKind } from '../../../Domain/Library/FileKind';
import { FileKindPolicy } from '../../../Domain/Library/FileKindPolicy';
import { FileLink } from '../../../Domain/Library/FileLink';
import type { FileLinkRepository } from '../../../Domain/Library/FileLinkRepository';
import { FolderTitle } from '../../../Domain/Library/FolderTitle';
import type { LibraryRoot } from '../../../Domain/Library/LibraryRoot';
import type { LibraryRootRepository } from '../../../Domain/Library/LibraryRootRepository';
import { LinkLocation } from '../../../Domain/Library/LinkLocation';
import { LinkTargetType, type LinkTarget } from '../../../Domain/Library/LinkTarget';
import { MasterVersion } from '../../../Domain/Library/MasterVersion';
import { ImportClassification } from '../../../Domain/Library/SongFolderClassifier';
import { newId, type Id } from '../../../Domain/Shared/Id';
import type { Instant } from '../../../Domain/Shared/Instant';
import { WorkStatus } from '../../../Domain/Shared/WorkStatus';
import { DefaultStageTemplate } from '../../../Domain/Studio/DefaultStageTemplate';
import { Song } from '../../../Domain/Studio/Song';
import type { SongRepository } from '../../../Domain/Studio/SongRepository';
import type { Today } from '../../Today';
import type { Transaction } from '../../Transaction';
import type { FileProbe } from '../FileProbe';
import type { ClassifiedFolder, PreviewSongFolderImportHandler } from '../PreviewSongFolderImport/PreviewSongFolderImportHandler';
import type { ImportSongFolders } from './ImportSongFolders';

export const IMPORT_FAILURE_UNREADABLE = 'unreadable';
export const IMPORT_FAILURE_NO_BASE_SONG = 'no_base_song';

interface PlannedLink {
    readonly path: string;
    readonly isDirectory: boolean;
    readonly kind: FileKind;
    readonly label: string | null;
}

class ImportRun {
    readonly report: ImportReportView = {
        created: 0,
        matched: 0,
        alreadyImported: 0,
        variants: 0,
        skipped: 0,
        linksAdded: 0,
        failures: [],
        songIds: [],
        linkIds: [],
    };
    private readonly taken = new Map<string, Set<string>>();

    constructor(
        private readonly songs: SongRepository,
        private readonly links: FileLinkRepository,
        private readonly roots: readonly LibraryRoot[],
        private readonly now: Instant,
    ) {}

    link(songId: Id<'Song'>, planned: PlannedLink): void {
        const target: LinkTarget = { type: LinkTargetType.Song, id: songId };
        const location = LinkLocation.of(planned.path, this.roots);
        const locations = this.locationsOf(target);
        if (locations.has(LinkLocation.key(location))) {
            return;
        }
        const version = FileKindPolicy.isVersioned(planned.kind) ? MasterVersion.parse(planned.path) : null;
        const link = FileLink.create(newId<'FileLink'>(), location, planned.isDirectory, planned.kind, target, version, this.now);
        link.relabel(planned.label);
        this.links.add(link);
        this.report.linkIds.push(link.id());
        locations.add(LinkLocation.key(location));
        this.report.linksAdded += 1;
    }

    create(title: string): Id<'Song'> {
        const song = Song.create(newId<'Song'>(), title, DefaultStageTemplate, this.now, WorkStatus.InProgress);
        this.songs.add(song);
        this.report.songIds.push(song.id());
        return song.id();
    }

    private locationsOf(target: LinkTarget): Set<string> {
        const key = `${target.type}:${target.id}`;
        let locations = this.taken.get(key);
        if (locations === undefined) {
            locations = new Set(this.links.ofTarget(target).map((link) => LinkLocation.key(link.location())));
            this.taken.set(key, locations);
        }
        return locations;
    }
}

function songLinks(entry: ClassifiedFolder): PlannedLink[] {
    const { folder } = entry;
    const links: PlannedLink[] = [{ path: folder.path, isDirectory: true, kind: FileKind.Folder, label: null }];
    if (folder.project !== null) {
        links.push({ path: folder.project.path, isDirectory: true, kind: FileKind.LogicProject, label: null });
    }
    if (folder.bounce !== null) {
        links.push({
            path: folder.bounce.path,
            isDirectory: false,
            kind: FileKindPolicy.infer(folder.bounce.path, false, LinkTargetType.Song),
            label: null,
        });
    }
    return links;
}

export class ImportSongFoldersHandler {
    constructor(
        private readonly preview: PreviewSongFolderImportHandler,
        private readonly songs: SongRepository,
        private readonly links: FileLinkRepository,
        private readonly roots: LibraryRootRepository,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    async handle(command: ImportSongFolders): Promise<ImportReportView> {
        const plan = await this.preview.plan(command.folder);
        const wanted = new Set(command.names);
        const selected = plan.folders.filter((entry) => wanted.has(entry.folder.name));
        const report = this.transaction.run(() => {
            const run = new ImportRun(this.songs, this.links, this.roots.all(), this.today.now());
            const songOfFolder = new Map<string, Id<'Song'>>();
            for (const entry of plan.folders) {
                if (entry.result.song !== null && entry.result.classification !== ImportClassification.Variant) {
                    songOfFolder.set(entry.folder.name, entry.result.song.id as Id<'Song'>);
                }
            }
            for (const entry of selected) {
                this.importOne(run, entry, songOfFolder);
            }
            for (const entry of selected.filter((candidate) => candidate.result.classification === ImportClassification.Variant)) {
                this.importVariant(run, entry, songOfFolder);
            }
            return run.report;
        });
        this.probe.clear();
        return report;
    }

    private importOne(run: ImportRun, entry: ClassifiedFolder, songOfFolder: Map<string, Id<'Song'>>): void {
        const { classification, song } = entry.result;
        switch (classification) {
            case ImportClassification.Song: {
                const id = run.create(FolderTitle.of(entry.folder.name));
                songOfFolder.set(entry.folder.name, id);
                run.report.created += 1;
                songLinks(entry).forEach((planned) => {
                    run.link(id, planned);
                });
                return;
            }
            case ImportClassification.Matched:
                if (song !== null) {
                    run.report.matched += 1;
                    songLinks(entry).forEach((planned) => {
                        run.link(song.id as Id<'Song'>, planned);
                    });
                }
                return;
            case ImportClassification.AlreadyImported:
                run.report.alreadyImported += 1;
                return;
            case ImportClassification.Unreadable:
                run.report.failures.push({ name: entry.folder.name, reason: IMPORT_FAILURE_UNREADABLE });
                return;
            case ImportClassification.Collection:
            case ImportClassification.Empty:
                run.report.skipped += 1;
                return;
            case ImportClassification.Variant:
                return;
        }
    }

    private importVariant(run: ImportRun, entry: ClassifiedFolder, songOfFolder: ReadonlyMap<string, Id<'Song'>>): void {
        const base = entry.result.variantOf === null ? undefined : songOfFolder.get(entry.result.variantOf);
        if (base === undefined) {
            run.report.failures.push({ name: entry.folder.name, reason: IMPORT_FAILURE_NO_BASE_SONG });
            return;
        }
        run.report.variants += 1;
        if (entry.folder.project !== null) {
            run.link(base, { path: entry.folder.project.path, isDirectory: true, kind: FileKind.LogicProject, label: entry.folder.name });
        }
    }
}
