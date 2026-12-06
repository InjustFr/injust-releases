import type {
    NextShootView,
    PostView,
    PromotedSongView,
    PublishingSettingsView,
    PublishingView,
    ReleaseRefView,
    ShootNoteView,
    ShootPreviewView,
    ShootView,
    SongRefView,
    StepVideoView,
} from '../../../contract/views';
import type { Release } from '../../Domain/Catalog/Release';
import { AgendaWindow } from '../../Domain/Planning/AgendaWindow';
import type { PlanStep } from '../../Domain/Planning/PlanStep';
import { StepKey } from '../../Domain/Planning/Template/StepKey';
import { SHOOT_BATCH_MAX, type PublishingSettings } from '../../Domain/Preferences/PublishingSettings';
import { PlannedPosts, type PlannedPost } from '../../Domain/Publishing/PlannedPost';
import { PostKey } from '../../Domain/Publishing/PostKey';
import { PostOrigin } from '../../Domain/Publishing/PostOrigin';
import { PromotionPhases } from '../../Domain/Publishing/PromotionPhases';
import { PromotionState, type PromotionStatus } from '../../Domain/Publishing/PromotionTimeline';
import { ShootBatch } from '../../Domain/Publishing/ShootBatch';
import { HORIZON_DAYS, MISSED_SHOWN_DAYS, RECENTLY_OUT_DAYS } from '../../Domain/Publishing/PublishingConstants';
import type { PublishingPlan } from '../../Domain/Publishing/PublishingPlan';
import { StepPosts } from '../../Domain/Publishing/StepPosts';
import type { Day } from '../../Domain/Shared/Day';
import type { Id } from '../../Domain/Shared/Id';
import { WorkStatuses } from '../../Domain/Shared/WorkStatus';
import type { Song } from '../../Domain/Studio/Song';
import type { CatalogIndex } from '../Catalog/CatalogIndex';
import { FootageViews } from './FootageViews';
import { releaseRef } from '../Catalog/ReleaseRef';
import type { StepReading } from '../Planning/PlanViews';

export const SONG_POSTS_SHOWN = 3;

export interface ShootReadings {
    readings(release: Release): StepReading[];
    shootNote(step: PlanStep, release: Release): ShootNoteView | null;
}

const SHOOT_ROWS: readonly StepKey[] = [StepKey.ShotListReady, StepKey.PhotoShoot, StepKey.VideoShoot, StepKey.PostReleaseShoot];

const songRef = (song: Song): SongRefView => ({ id: song.id(), title: song.title() });

const compareDays = (a: Day | null, b: Day | null): number => {
    if (a === null || b === null) {
        return a === b ? 0 : a === null ? 1 : -1;
    }
    return b.daysUntil(a);
};

const byTitle = (a: PromotedSongView, b: PromotedSongView): number =>
    a.song.title.localeCompare(b.song.title, 'fr', { numeric: true }) || (a.song.id < b.song.id ? -1 : a.song.id > b.song.id ? 1 : 0);

const dayOrNull = (raw: string | null): string => raw ?? '9999-12-31';

const compareRaw = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function settingsView(settings: PublishingSettings): PublishingSettingsView {
    return {
        everyDays: settings.everyDays,
        dayBefore: settings.dayBefore,
        releaseDay: settings.releaseDay,
        dayAfter: settings.dayAfter,
        platforms: [...settings.platforms.all()],
        shootBatch: settings.shootBatch,
    };
}

export class PublishingViews {
    readonly plan: PublishingPlan;
    readonly footage: FootageViews;

    constructor(
        private readonly index: CatalogIndex,
        private readonly today: Day,
        missing: ReadonlySet<Id<'FileLink'>> = new Set(),
    ) {
        this.plan = index.publishing(today);
        this.footage = new FootageViews(index, this.plan, today, missing);
    }

    post(planned: PlannedPost): PostView {
        const { record, step, release } = planned;
        const songId = planned.songId;
        const song = songId === null ? null : this.songOrNull(songId);
        const generated = planned.key.isStep() || (planned.key.isSlot() && this.plan.generated(planned.key));
        const open = WorkStatuses.isOpen(planned.status);
        const reliance = songId === null ? null : this.plan.facts.footage.reliesOn(planned.kind, songId, planned.day);
        return {
            key: planned.key.toString(),
            origin: planned.origin,
            day: planned.day.toString(),
            moment: planned.moment,
            kind: planned.kind,
            title: planned.title,
            notes: planned.notes,
            song: song === null ? null : songRef(song),
            release: release === null ? null : releaseRef(release, this.today),
            step: step === null || release === null ? null : { id: step.id(), templateKey: step.key() ?? '', releaseId: release.id() },
            status: planned.status,
            completedAt: planned.completedAt?.toString() ?? null,
            progress: planned.progress,
            missed: PlannedPosts.isMissed(planned, this.today),
            late: PlannedPosts.isLate(planned, this.today),
            moved: planned.moved,
            plannedDay: planned.plannedDay?.toString() ?? null,
            outOfPlan: planned.outOfPlan && open,
            recorded: record !== null,
            footage: reliance === null || !open ? null : { source: reliance.source, from: reliance.from.toString() },
            inReleaseWeekOf: planned.inReleaseWeekOf === null ? null : releaseRef(planned.inReleaseWeekOf, this.today),
            deletable: record !== null && (record.isAdded() || !generated),
            resettable: record !== null && !record.isAdded() && open && generated,
            clips: this.footage.clipRefs(planned),
            stockLeft: planned.stockLeft,
            clipNote: this.footage.clipNote(planned),
            series: this.seriesOf(planned),
            seriesFixed: planned.key.isEpisode(),
        };
    }

    private seriesOf(planned: PlannedPost): PostView['series'] {
        const series = planned.seriesId === null ? null : this.index.findSeries(planned.seriesId);
        return series === null ? null : { id: series.id(), name: series.name(), number: this.plan.episodeOf(planned.key) };
    }

    posts(from: Day, until: Day): PostView[] {
        return this.plan.between(from, until).map((planned) => this.post(planned));
    }

    agendaPosts(until: Day): PlannedPost[] {
        return this.plan
            .between(this.today, until)
            .filter((planned) => planned.origin !== PostOrigin.Step && WorkStatuses.isOpen(planned.status));
    }

    videosToday(): number {
        return this.agendaPosts(this.today).length;
    }

    song(song: Song): PromotedSongView {
        const status = this.statusOf(song);
        const outSince = PromotionPhases.latestOut(this.index.releasesOf(song.id()), this.today);
        const mine = this.plan.posts.filter((planned) => planned.songId === song.id());
        const last = mine.filter((planned) => !planned.day.isAfter(this.today)).at(-1) ?? null;
        const next = mine.find((planned) => !planned.day.isBefore(this.today) && WorkStatuses.isOpen(planned.status)) ?? null;
        const ref = (release: Release | null): ReleaseRefView | null => (release === null ? null : releaseRef(release, this.today));
        return {
            song: songRef(song),
            state: status.state,
            since: status.since?.toString() ?? null,
            stopsOn: status.stopsOn?.toString() ?? null,
            joinsOn: status.joinsOn?.toString() ?? null,
            joinsWith: ref(status.joinsWith),
            stoppedOn: status.stoppedOn?.toString() ?? null,
            backOn: status.backOn?.toString() ?? null,
            backWith: ref(status.backWith),
            phase: status.state === PromotionState.None ? null : PromotionPhases.phaseOf(this.index.releasesOf(song.id()), this.today),
            outSince: outSince?.toString() ?? null,
            lastPost: last?.day.toString() ?? null,
            nextPost: next === null ? null : this.post(next),
        };
    }

    songPosts(songId: Id<'Song'>): PostView[] {
        return this.plan.posts
            .filter((planned) => planned.songId === songId && !planned.day.isBefore(this.today) && WorkStatuses.isOpen(planned.status))
            .slice(0, SONG_POSTS_SHOWN)
            .map((planned) => this.post(planned));
    }

    video(release: Release, step: PlanStep): StepVideoView | null {
        const kind = StepPosts.kindOf(step.key());
        const songId = kind === null ? null : this.plan.facts.focusOf(release);
        const song = songId === null ? null : this.songOrNull(songId);
        if (kind === null || song === null || step.deadline(release.releaseOn()) === null) {
            return null;
        }
        const planned = this.plan.post(PostKey.step(step.id()));
        const other = planned?.inReleaseWeekOf ?? null;
        return {
            kind,
            song: songRef(song),
            inReleaseWeekOf: other === null ? null : releaseRef(other, this.today),
            clips: planned === null ? [] : this.footage.clipRefs(planned),
            stockLeft: planned?.stockLeft ?? null,
            clipNote: planned === null ? null : this.footage.clipNote(planned),
        };
    }

    page(releases: ShootReadings): PublishingView {
        const horizon = this.today.plus(HORIZON_DAYS);
        const late = this.plan.posts
            .filter((planned) => planned.day.isBefore(this.today) && PlannedPosts.isLate(planned, this.today))
            .map((planned) => this.post(planned));
        const missed = this.plan
            .between(this.today.plus(-MISSED_SHOWN_DAYS), this.today.plus(-1))
            .filter((planned) => PlannedPosts.isMissed(planned, this.today))
            .map((planned) => this.post(planned));
        const songs = this.index.songs().filter((song) => !song.isShelved());
        const views = songs.map((song) => this.song(song));
        const active = views.filter((view) => view.state === PromotionState.Active);
        const waiting = views.filter((view) => view.state === PromotionState.Waiting);
        const returning = views.filter((view) => view.state === PromotionState.Stopped && view.backOn !== null);
        const recent = views.filter((view) => view.state === PromotionState.None && this.isRecentlyOut(view.song.id as Id<'Song'>));
        return {
            today: this.today.toString(),
            weekEnd: AgendaWindow.weekEnd(this.today).toString(),
            nextWeekEnd: AgendaWindow.nextWeekEnd(this.today).toString(),
            horizon: horizon.toString(),
            settings: settingsView(this.index.publishingSettings),
            late,
            missed,
            posts: this.posts(this.today, horizon),
            songs: [
                ...active.sort(
                    (a, b) => compareRaw(dayOrNull(a.nextPost?.day ?? null), dayOrNull(b.nextPost?.day ?? null)) || byTitle(a, b),
                ),
                ...waiting.sort((a, b) => compareRaw(dayOrNull(a.joinsOn), dayOrNull(b.joinsOn)) || byTitle(a, b)),
                ...returning.sort((a, b) => compareRaw(dayOrNull(a.backOn), dayOrNull(b.backOn)) || byTitle(a, b)),
                ...recent.sort((a, b) => compareRaw(dayOrNull(b.outSince), dayOrNull(a.outSince)) || byTitle(a, b)),
            ],
            stopped: views
                .filter((view) => view.state === PromotionState.Stopped && view.backOn === null)
                .sort((a, b) => compareRaw(dayOrNull(b.stoppedOn), dayOrNull(a.stoppedOn)) || byTitle(a, b)),
            shoots: this.shoots(horizon, releases),
            nextShoot: this.nextShoot(),
            releaseDays: this.releaseDays(horizon),
        };
    }

    shootPreview(day: Day): ShootPreviewView {
        return {
            day: day.toString(),
            size: this.index.publishingSettings.shootBatch,
            videos: ShootBatch.from(this.plan.posts, day, SHOOT_BATCH_MAX).map((planned) => this.post(planned)),
        };
    }

    private nextShoot(): NextShootView | null {
        const batch = ShootBatch.next(this.plan.posts, this.today, this.index.publishingSettings.shootBatch);
        const first = batch[0];
        if (first === undefined) {
            return null;
        }
        return {
            keys: batch.map((planned) => planned.key.toString()),
            day: first.day.toString(),
            videos: ShootBatch.bySong(batch, (id) => this.index.findSeries(id)?.name() ?? null).map((group) => {
                const song = group.songId === null ? null : this.songOrNull(group.songId);
                return { song: song === null ? null : songRef(song), title: group.title, count: group.count };
            }),
        };
    }

    private shoots(horizon: Day, releases: ShootReadings): ShootView[] {
        return this.index
            .releases()
            .flatMap((release) =>
                releases.readings(release).flatMap((reading) => {
                    const { step, deadline } = reading;
                    const key = step.key();
                    if (key === null || !SHOOT_ROWS.includes(key) || !step.isOpen() || deadline === null || deadline.isAfter(horizon)) {
                        return [];
                    }
                    const note = releases.shootNote(step, release);
                    return [
                        {
                            deadline,
                            position: step.position(),
                            view: {
                                step: {
                                    id: step.id(),
                                    templateKey: key,
                                    title: step.title(),
                                    deadline: deadline.toString(),
                                    status: reading.status,
                                    late: reading.overdue,
                                },
                                release: releaseRef(release, this.today),
                                sharedWith: note?.sharedWith ?? [],
                                toFilm: note?.toFilm ?? null,
                                clips: this.footage.stepCounts(step.id()),
                            },
                        },
                    ];
                }),
            )
            .sort((a, b) => compareDays(a.deadline, b.deadline) || a.position - b.position)
            .map((entry) => entry.view);
    }

    private releaseDays(horizon: Day): PublishingView['releaseDays'] {
        const days = new Map<string, ReleaseRefView[]>();
        for (const release of this.index.releases()) {
            const releaseOn = release.releaseOn();
            if (releaseOn === null || releaseOn.isBefore(this.today) || releaseOn.isAfter(horizon)) {
                continue;
            }
            days.set(releaseOn.toString(), [...(days.get(releaseOn.toString()) ?? []), releaseRef(release, this.today)]);
        }
        return [...days].map(([day, list]) => ({ day, releases: list }));
    }

    private statusOf(song: Song): PromotionStatus {
        const timeline = this.plan.timelineOf(song.id());
        if (timeline === null) {
            return {
                state: PromotionState.None,
                since: null,
                stopsOn: null,
                joinsOn: null,
                joinsWith: null,
                stoppedOn: null,
                backOn: null,
                backWith: null,
            };
        }
        return timeline.state(this.today);
    }

    private isRecentlyOut(songId: Id<'Song'>): boolean {
        const outSince = PromotionPhases.latestOut(this.index.releasesOf(songId), this.today);
        return outSince !== null && outSince.daysUntil(this.today) <= RECENTLY_OUT_DAYS;
    }

    private songOrNull(songId: Id<'Song'>): Song | null {
        return this.index.findSong(songId);
    }
}
