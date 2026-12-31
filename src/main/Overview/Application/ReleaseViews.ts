import type {
    FileLinkView,
    ReleaseDetailView,
    ReleaseResultsView,
    ReleaseSummaryView,
    ReusedIsrcView,
    SongRefView,
    TrackView,
    WarningView,
} from '../../../contract/views';
import { ReleaseChecks } from '../../Planning/Domain/Check/ReleaseChecks';
import type { ReleaseWarning } from '../../Planning/Domain/Check/ReleaseWarning';
import type { Release } from '../../Catalog/Domain/Release';
import { ReleaseTypes } from '../../Catalog/Domain/ReleaseType';
import { ReleaseTypeClassifier } from '../../Catalog/Domain/ReleaseTypeClassifier';
import { SingleDates } from '../../Planning/Domain/SingleDates';
import { LinkTargetType } from '../../Library/Domain/LinkTarget';
import { PitchCandidates } from '../../Planning/Domain/PitchCandidates';
import { StepKey } from '../../Planning/Domain/Template/StepKey';
import type { Day } from '../../Shared/Domain/Day';
import type { Id } from '../../Shared/Domain/Id';
import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { Song } from '../../Studio/Domain/Song';
import { ReleaseSheetViews } from '../../Distribution/Application/ReleaseSheetViews';
import { FileLinkViews } from '../../Library/Application/FileLinkViews';
import type { LinkReadings } from '../../Library/Application/LinkReader';
import { PlanViews, type StepReading } from '../../Planning/Application/PlanViews';
import { PublishingViews } from '../../Publishing/Application/PublishingViews';
import { ReleaseReadings } from '../../Publishing/Application/ReleaseReadings';
import { SongViews } from './SongViews';
import type { CatalogIndex } from '../../Publishing/Application/CatalogIndex';
import { releaseRef } from '../../Catalog/Application/ReleaseRef';

export type ReleaseResults = (release: Release) => ReleaseResultsView | null;

export interface ReleaseFiles {
    readonly readings: LinkReadings;
    readonly home: string;
}

const songRef = (song: Song): SongRefView => ({ id: song.id(), title: song.title() });

const warningView = (warning: ReleaseWarning): WarningView => ({
    code: warning.code,
    severity: warning.severity,
    params: { ...warning.params },
});

export class ReleaseViews {
    private readonly warningsCache = new Map<string, ReleaseWarning[]>();
    private publishingViews: PublishingViews | null = null;
    private readonly releaseReadings: ReleaseReadings;

    constructor(
        private readonly index: CatalogIndex,
        private readonly today: Day,
        private readonly missing: ReadonlySet<Id<'FileLink'>>,
        private readonly files: ReleaseFiles | null = null,
        private readonly checks: ReleaseChecks = ReleaseChecks.standard(),
        private readonly results: ReleaseResults = () => null,
    ) {
        this.releaseReadings = new ReleaseReadings(index, today);
    }

    overdueCount(): number {
        return this.index.releases().reduce((sum, release) => sum + this.readings(release).filter((reading) => reading.overdue).length, 0);
    }

    summary(release: Release): ReleaseSummaryView {
        const parent = this.index.parentOf(release);
        const cover = release.coverLinkId();
        return {
            ...releaseRef(release, this.today),
            daysToGo: release.daysToGo(this.today),
            parent: parent === null ? null : releaseRef(parent, this.today),
            trackCount: release.tracks().length,
            singleCount: this.index.childrenOf(release).length,
            planCounts: PlanViews.counts(this.readings(release), this.today),
            coverLinkId: cover === null || this.missing.has(cover) ? null : cover,
            warningCount: this.warnings(release).length,
        };
    }

    detail(release: Release): ReleaseDetailView {
        const { today } = this;
        const songs = this.index.songsOf(release);
        const durations = songs.map((song) => song.traits().durationSeconds);
        const fit = ReleaseTypeClassifier.acceptable(durations);
        const readings = this.readings(release);
        const nextSingle = ReleaseTypes.canHaveSingles(release.type())
            ? SingleDates.defaultDate(release, this.index.planOf(release), this.index.childrenOf(release), today)
            : null;
        return {
            ...this.summary(release),
            today: today.toString(),
            upc: release.upc()?.toString() ?? null,
            notes: release.notes(),
            celebratedAt: release.celebratedAt()?.toString() ?? null,
            createdAt: release.createdAt().toString(),
            durationSeconds: fit.durationsKnown ? ReleaseTypeClassifier.totalSeconds(durations) : null,
            durationsKnown: fit.durationsKnown,
            tracks: this.tracks(release, songs),
            singles: this.index.childrenOf(release).map((single) => this.summary(single)),
            nextSingleDate: nextSingle?.day.toString() ?? null,
            nextSingleSlot: nextSingle?.slot ?? null,
            pitchCandidates: this.pitchCandidates(release, songs),
            reusedIsrcs: songs.flatMap((song) => this.reusedIsrc(release, song)),
            deliveredToDistributor: readings.some(
                (reading) => reading.step.key() === StepKey.DistributionSubmitted && reading.status === WorkStatus.Done,
            ),
            plan: PlanViews.view(readings, release, today, {
                files: (stepId) => this.filesOn(LinkTargetType.PlanStep, stepId),
                shoot: (step) => this.releaseReadings.shootNote(step, release),
                video: (step) => this.publishing().video(release, step),
                clips: (step) => this.publishing().footage.stepCounts(step.id()),
                plan: this.index.planOf(release),
            }),
            files: this.filesOn(LinkTargetType.Release, release.id()),
            warnings: this.warnings(release).map(warningView),
            results: this.results(release),
            ...ReleaseSheetViews.detailFacts(this.index, release, today, this.missing),
        };
    }

    publishing(): PublishingViews {
        this.publishingViews ??= new PublishingViews(this.index, this.today, this.missing);
        return this.publishingViews;
    }

    readings(release: Release): StepReading[] {
        return this.releaseReadings.readings(release);
    }

    private filesOn(type: LinkTargetType, id: string): FileLinkView[] {
        if (this.files === null) {
            return [];
        }
        return FileLinkViews.list(this.index.linksOf({ type, id }), this.files.readings, this.files.home);
    }

    private tracks(release: Release, songs: readonly Song[]): TrackView[] {
        const byId = new Map(songs.map((song) => [song.id(), song]));
        return release.tracks().flatMap((track) => {
            const song = byId.get(track.songId);
            if (song === undefined) {
                return [];
            }
            const single = this.index.singleCarrying(release, song.id());
            return [
                {
                    position: track.position,
                    song: SongViews.summary(song, this.index.releasesOf(song.id()), this.today, this.index.neededBy(song.id(), this.today)),
                    single: single === null ? null : releaseRef(single, this.today),
                    finalMaster: this.finalMaster(song),
                },
            ];
        });
    }

    private finalMaster(song: Song): FileLinkView | null {
        const id = song.finalMasterLinkId();
        const reading = id === null ? undefined : this.files?.readings.get(id);
        return reading === undefined || this.files === null ? null : FileLinkViews.view(reading, this.files.home, id);
    }

    private pitchCandidates(release: Release, songs: readonly Song[]): SongRefView[] {
        const candidates = new Set(
            PitchCandidates.of(release, this.index.planOf(release), (songId) => this.index.releasesOf(songId), this.today),
        );
        return songs.filter((song) => candidates.has(song.id())).map(songRef);
    }

    private reusedIsrc(release: Release, song: Song): ReusedIsrcView[] {
        const first = this.index.releasesOf(song.id()).find((candidate) => candidate.id() !== release.id() && candidate.isOut(this.today));
        if (first === undefined) {
            return [];
        }
        return [{ song: songRef(song), isrc: song.isrc()?.toString() ?? null, firstRelease: releaseRef(first, this.today) }];
    }

    private warnings(release: Release): ReleaseWarning[] {
        let warnings = this.warningsCache.get(release.id());
        if (warnings === undefined) {
            warnings = this.checks.warnings({
                release,
                songs: this.index.songsOf(release),
                parent: this.index.parentOf(release),
                singles: this.index.childrenOf(release),
                plan: this.index.planOf(release),
                others: this.index.others(release),
                today: this.today,
                missingLinks: this.missing,
            });
            this.warningsCache.set(release.id(), warnings);
        }
        return warnings;
    }
}
