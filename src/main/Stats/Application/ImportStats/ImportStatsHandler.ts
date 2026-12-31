import type { StatsImportReportView } from '../../../../contract/views';
import type { PostRepository } from '../../../Publishing/Domain/PostRepository';
import { newId } from '../../../Shared/Domain/Id';
import { StatsSongNeeded } from '../../Domain/Exception/StatsSongNeeded';
import { UnreadableReason, UnreadableStatsFile } from '../../Domain/Exception/UnreadableStatsFile';
import { StatsImportPlanner, type PlanEntry } from '../../Domain/StatsImportPlanner';
import type { StatsRepository } from '../../Domain/StatsRepository';
import { CatalogIndex } from '../../../Publishing/Application/CatalogIndex';
import type { CatalogReader } from '../../../Publishing/Application/CatalogReader';
import type { Today } from '../../../Shared/Application/Today';
import type { Transaction } from '../../../Shared/Application/Transaction';
import { keepMatchedPosts } from '../KeepMatchedPosts';
import { StatMatching } from '../StatMatching';
import type { StatsFileReader } from '../StatsFileReader';
import { StatsFiles, type LoadedEntry } from '../StatsFiles';
import type { ImportStats } from './ImportStats';

export class ImportStatsHandler {
    constructor(
        private readonly reader: StatsFileReader,
        private readonly catalog: CatalogReader,
        private readonly stats: StatsRepository,
        private readonly posts: PostRepository,
        private readonly transaction: Transaction,
        private readonly today: Today,
    ) {}

    async handle(command: ImportStats): Promise<StatsImportReportView> {
        const today = this.today.date();
        const paths = [...new Set(command.files.map((file) => file.path))];
        const loaded = await StatsFiles.load(this.reader, paths, today);
        const entries = command.files.map((request): PlanEntry => {
            const entry = loaded.find((candidate) => candidate.path === request.path && candidate.entryName === request.entry);
            const file = this.usable(entry, request.entry ?? StatsFiles.baseName(request.path));
            if (file.needsSong() && request.songId === null) {
                throw new StatsSongNeeded(request.entry ?? StatsFiles.baseName(request.path));
            }
            return {
                file,
                fileName: entry?.fileName ?? StatsFiles.baseName(request.path),
                entryName: request.entry,
                sha256: entry?.sha256 ?? '',
                asOf: request.asOf,
                period: request.period,
                songId: request.songId,
            };
        });
        return this.transaction.run(() => {
            const index = new CatalogIndex(this.catalog.snapshot());
            for (const entry of entries) {
                if (entry.songId !== null) {
                    index.song(entry.songId);
                }
            }
            const planned = StatsImportPlanner.plan(
                entries,
                {
                    imported: new Map(this.stats.imports().map((summary) => [summary.sha256, summary.importedAt])),
                    snapshots: this.stats.snapshots(),
                    aliases: this.stats.aliases(),
                },
                StatMatching.context(index, today),
                this.today.now(),
                { importId: () => newId<'StatImport'>(), rowId: () => newId<'StatRow'>() },
            );
            const written = planned.flatMap((plan) => (plan.statImport === null ? [] : [plan]));
            for (const plan of written) {
                if (plan.statImport !== null) {
                    this.stats.add(plan.statImport);
                    if (!plan.setAside) {
                        keepMatchedPosts(plan.statImport.rows(), this.posts, this.today.now());
                    }
                }
            }
            return {
                importIds: written.flatMap((plan) => (plan.statImport === null ? [] : [plan.statImport.id()])),
                files: written.length,
                rows: written.reduce((total, plan) => total + plan.counts.rows, 0),
                unmatched: written.reduce((total, plan) => total + plan.counts.unmatched, 0),
                postedNotTicked: written.reduce((total, plan) => total + plan.postedNotTicked, 0),
            };
        });
    }

    private usable(entry: LoadedEntry | undefined, name: string): NonNullable<LoadedEntry['file']> {
        if (entry === undefined) {
            throw new UnreadableStatsFile(name, UnreadableReason.Missing);
        }
        if (entry.refusal !== null) {
            throw entry.refusal;
        }
        if (entry.file === null) {
            throw new UnreadableStatsFile(name, UnreadableReason.Missing);
        }
        return entry.file;
    }
}
