import type { StatsImportPreviewFileView, StatsImportPreviewView } from '../../../../contract/views';
import { newId, type Id } from '../../../Shared/Domain/Id';
import { StatFile } from '../../Domain/StatFile';
import { StatsImportPlanner, type PlanEntry } from '../../Domain/StatsImportPlanner';
import type { StatsRepository } from '../../Domain/StatsRepository';
import { TitleKey } from '../../Domain/TitleKey';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import { StatMatching } from '../StatMatching';
import type { StatsFileReader } from '../StatsFileReader';
import { StatsFiles, type LoadedEntry } from '../StatsFiles';
import type { PreviewStatsImport } from './PreviewStatsImport';

const ZERO = { rows: 0, new: 0, updated: 0, unchanged: 0, unmatched: 0, notVideo: 0 };

export const StatsPreview = {
    songGuess(entry: LoadedEntry, index: CatalogIndex): Id<'Song'> | null {
        if (entry.file?.needsSong() !== true) {
            return null;
        }
        const hint = TitleKey.key(StatFile.songHintOf(entry.entryName === null ? entry.fileName : StatsFiles.baseName(entry.entryName)));
        const found = index.songs().filter((song) => TitleKey.key(song.title()) === hint);
        const [only] = found;
        return found.length === 1 && only !== undefined ? only.id() : null;
    },
};

export class PreviewStatsImportHandler {
    constructor(
        private readonly reader: StatsFileReader,
        private readonly catalog: CatalogReader,
        private readonly stats: StatsRepository,
        private readonly today: Today,
    ) {}

    async handle(command: PreviewStatsImport): Promise<StatsImportPreviewView> {
        const today = this.today.date();
        const loaded = await StatsFiles.load(this.reader, command.paths, today);
        const index = new CatalogIndex(this.catalog.snapshot());
        const guesses = new Map(loaded.map((entry) => [entry, StatsPreview.songGuess(entry, index)]));
        const entries: { loaded: LoadedEntry; plan: PlanEntry }[] = loaded.flatMap((entry) =>
            entry.file === null
                ? []
                : [
                      {
                          loaded: entry,
                          plan: {
                              file: entry.file,
                              fileName: entry.fileName,
                              entryName: entry.entryName,
                              sha256: entry.sha256,
                              asOf: entry.file.asOf,
                              period: entry.file.period,
                              songId: guesses.get(entry) ?? null,
                          },
                      },
                  ],
        );
        const planned = StatsImportPlanner.plan(
            entries.map((entry) => entry.plan),
            {
                imported: new Map(this.stats.imports().map((summary) => [summary.sha256, summary.importedAt])),
                snapshots: this.stats.snapshots(),
                aliases: this.stats.aliases(),
            },
            StatMatching.context(index, today),
            this.today.now(),
            { importId: () => newId<'StatImport'>(), rowId: () => newId<'StatRow'>() },
        );
        const byEntry = new Map(entries.map((entry, position) => [entry.loaded, planned[position]]));
        return {
            files: loaded.map((entry): StatsImportPreviewFileView => {
                const plan = byEntry.get(entry);
                const guess = guesses.get(entry) ?? null;
                return {
                    path: entry.path,
                    entry: entry.entryName,
                    name: entry.entryName ?? entry.fileName,
                    format: entry.file?.format ?? null,
                    refusal:
                        entry.refusal === null ? null : { type: entry.refusal.key, params: { ...entry.refusal.params }, violations: [] },
                    encodingNote: entry.encodingNote,
                    dayFirst: entry.file?.dayFirst ?? false,
                    unreadableValues: entry.file?.unreadableValues ?? 0,
                    asOf: (entry.file?.asOf ?? today).toString(),
                    period: entry.file?.period ?? null,
                    needsSong: entry.file?.needsSong() ?? false,
                    songGuess: guess,
                    counts: plan?.counts ?? ZERO,
                    setAside: plan?.setAside ?? false,
                    alreadyImportedOn: plan?.alreadyImportedOn?.toString() ?? null,
                };
            }),
            songs: index
                .songs()
                .filter((song) => !song.isShelved())
                .map((song) => ({ id: song.id(), title: song.title() }))
                .sort((a, b) => a.title.localeCompare(b.title, 'fr', { numeric: true })),
        };
    }
}
