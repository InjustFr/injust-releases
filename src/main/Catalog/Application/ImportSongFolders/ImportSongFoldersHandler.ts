import type { ImportReportView } from '../../../../contract/views';
import { FileKind } from '../../../Library/Domain/FileKind';
import { FileKindPolicy } from '../../../Library/Domain/FileKindPolicy';
import { FileTypes } from '../../../Library/Domain/FileType';
import { FolderTitle } from '../../../Library/Domain/FolderTitle';
import { LinkTargetType } from '../../../Library/Domain/LinkTarget';
import { ImportClassification } from '../../../Library/Domain/SongFolderClassifier';
import { newId, type Id } from '../../../Shared/Domain/Id';
import type { Instant } from '../../../Shared/Domain/Instant';
import { WorkStatus } from '../../../Shared/Domain/WorkStatus';
import { DefaultStageTemplate } from '../../../Studio/Domain/DefaultStageTemplate';
import { Song } from '../../../Studio/Domain/Song';
import type { SongRepository } from '../../../Studio/Domain/SongRepository';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import type { FileProbe } from '../../../Library/Application/FileProbe';
import type { LinkWriter, ResolvedLink } from '../../../Library/Application/LinkWriter';
import type { ReadablePath } from '../../../Library/Application/ReadablePath';
import type { ClassifiedFolder, SongFolderImportPlanner } from '../SongFolderImportPlanner';
import type { ImportSongFolders } from './ImportSongFolders';

export const IMPORT_FAILURE_UNREADABLE = 'unreadable';
export const IMPORT_FAILURE_NO_BASE_SONG = 'no_base_song';

interface PlannedLink {
    readonly path: string;
    readonly isDirectory: boolean;
    readonly kind: FileKind;
    readonly label: string | null;
}

const isSameType = (planned: PlannedLink, file: ReadablePath): boolean =>
    file.isDirectory === planned.isDirectory &&
    FileTypes.of(file.path, file.isDirectory).type === FileTypes.of(planned.path, planned.isDirectory).type;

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
    readonly requests: ResolvedLink[] = [];

    constructor(
        private readonly songs: SongRepository,
        private readonly files: ReadonlyMap<string, ReadablePath | null>,
        private readonly now: Instant,
    ) {}

    link(songId: Id<'Song'>, planned: PlannedLink): void {
        const file = this.files.get(planned.path) ?? null;
        if (file === null || !isSameType(planned, file)) {
            return;
        }
        this.requests.push({
            request: {
                path: file.path,
                target: { type: LinkTargetType.Song, id: songId },
                kind: planned.kind,
                version: 'parse',
                label: planned.label,
            },
            file,
        });
    }

    create(title: string): Id<'Song'> {
        const song = Song.create(newId<'Song'>(), title, DefaultStageTemplate, this.now, WorkStatus.InProgress);
        this.songs.add(song);
        this.report.songIds.push(song.id());
        return song.id();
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

function variantLink(entry: ClassifiedFolder): PlannedLink | null {
    const { project } = entry.folder;
    return project === null ? null : { path: project.path, isDirectory: true, kind: FileKind.LogicProject, label: entry.folder.name };
}

export class ImportSongFoldersHandler {
    constructor(
        private readonly planner: SongFolderImportPlanner,
        private readonly songs: SongRepository,
        private readonly writer: LinkWriter,
        private readonly probe: FileProbe,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    async handle(command: ImportSongFolders): Promise<ImportReportView> {
        const plan = await this.planner.plan(command.folder);
        const wanted = new Set(command.names);
        const selected = plan.folders.filter((entry) => wanted.has(entry.folder.name));
        const files = await this.resolve(selected);
        const now = this.today.now();
        const report = this.transaction.run(() => {
            const run = new ImportRun(this.songs, files, now);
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
            const outcome = this.writer.write(run.requests, now);
            run.report.linkIds.push(...outcome.links.map((link) => link.id()));
            run.report.linksAdded = outcome.links.length;
            return run.report;
        });
        this.probe.clear();
        return report;
    }

    private async resolve(selected: readonly ClassifiedFolder[]): Promise<Map<string, ReadablePath | null>> {
        const paths = new Set(
            selected.flatMap((entry) =>
                [...songLinks(entry), variantLink(entry)].flatMap((planned) => (planned === null ? [] : [planned.path])),
            ),
        );
        return new Map(await Promise.all([...paths].map(async (path) => [path, await this.writer.readable(path)] as const)));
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
        const planned = variantLink(entry);
        if (planned !== null) {
            run.link(base, planned);
        }
    }
}
