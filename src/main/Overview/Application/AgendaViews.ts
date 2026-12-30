import type { AgendaItemView, SongSummaryView, StepVideoView } from '../../../contract/views';
import type { Release } from '../../Catalog/Domain/Release';
import { AgendaBucket, AgendaWindow } from '../../Planning/Domain/AgendaWindow';
import type { GatedStage } from '../../Planning/Domain/Gate';
import { NeededBy, type NeededByDay } from '../../Planning/Domain/NeededBy';
import type { PlanStep } from '../../Planning/Domain/PlanStep';
import type { Day } from '../../Shared/Domain/Day';
import { WorkStatuses } from '../../Shared/Domain/WorkStatus';
import type { Song } from '../../Studio/Domain/Song';
import { StageKey } from '../../Studio/Domain/StageKey';
import type { CatalogIndex } from '../../Publishing/Application/CatalogIndex';
import type { ReleaseViews } from './ReleaseViews';
import { releaseRef } from '../../Catalog/Application/ReleaseRef';
import { SongViews } from './SongViews';
import { PlanViews } from '../../Planning/Application/PlanViews';

export const FOCUS_SONGS_MAX = 6;

const STAGE_FIRST = 0;
const STEP_SECOND = 1;
const POST_LAST = 2;
const AFTER_EVERY_RELEASE = Number.MAX_SAFE_INTEGER;
const GATED_STAGES: readonly GatedStage[] = [StageKey.Mixing, StageKey.Mastering];

interface AgendaEntry {
    readonly view: AgendaItemView;
    readonly deadline: Day;
    readonly release: number;
    readonly kind: number;
    readonly rank: number;
    readonly position: number;
    readonly id: string;
}

export interface Agenda {
    readonly overdue: AgendaItemView[];
    readonly thisWeek: AgendaItemView[];
    readonly nextWeek: AgendaItemView[];
    readonly later: AgendaItemView[];
    readonly beyondCount: number;
}

const compareDays = (a: Day, b: Day): number => (a.equals(b) ? 0 : a.isBefore(b) ? -1 : 1);

const compareEntries = (a: AgendaEntry, b: AgendaEntry): number =>
    compareDays(a.deadline, b.deadline) ||
    a.release - b.release ||
    a.kind - b.kind ||
    a.rank - b.rank ||
    a.position - b.position ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const byNeed = (a: { need: NeededByDay; song: Song }, b: { need: NeededByDay; song: Song }): number =>
    compareDays(a.need.day, b.need.day) ||
    GATED_STAGES.indexOf(a.need.stage) - GATED_STAGES.indexOf(b.need.stage) ||
    b.song.progress() - a.song.progress() ||
    a.song.title().localeCompare(b.song.title(), 'fr', { numeric: true }) ||
    (a.song.id() < b.song.id() ? -1 : a.song.id() > b.song.id() ? 1 : 0);

export class AgendaViews {
    private readonly releaseOrder: ReadonlyMap<string, number>;

    constructor(
        private readonly index: CatalogIndex,
        private readonly releases: ReleaseViews,
        private readonly today: Day,
    ) {
        this.releaseOrder = new Map(index.releases().map((release, rank) => [release.id(), rank]));
    }

    agenda(): Agenda {
        const listed: Record<Exclude<AgendaBucket, typeof AgendaBucket.Beyond>, AgendaItemView[]> = {
            overdue: [],
            thisWeek: [],
            nextWeek: [],
            later: [],
        };
        let beyondCount = 0;
        for (const entry of [...this.stepEntries(), ...this.stageEntries(), ...this.postEntries()].sort(compareEntries)) {
            const bucket = AgendaWindow.bucket(entry.deadline, this.today);
            if (bucket === AgendaBucket.Beyond) {
                beyondCount += 1;
            } else {
                listed[bucket].push(entry.view);
            }
        }
        return { ...listed, beyondCount };
    }

    focusSongs(): SongSummaryView[] {
        return this.index
            .songs()
            .flatMap((song) => {
                const need = NeededBy.firstOpen(this.index.neededBy(song.id(), this.today), song);
                return need === null ? [] : [{ need, song }];
            })
            .sort(byNeed)
            .slice(0, FOCUS_SONGS_MAX)
            .map(({ song }) =>
                SongViews.summary(song, this.index.releasesOf(song.id()), this.today, this.index.neededBy(song.id(), this.today)),
            );
    }

    private rankOf(release: Release): number {
        return this.releaseOrder.get(release.id()) ?? this.releaseOrder.size;
    }

    private stepEntries(): AgendaEntry[] {
        return this.index.releases().flatMap((release) =>
            this.releases.readings(release).flatMap((reading): AgendaEntry[] => {
                const { step, deadline, status } = reading;
                if (deadline === null || !WorkStatuses.isOpen(status)) {
                    return [];
                }
                const view: AgendaItemView = {
                    kind: 'step',
                    id: step.id(),
                    release: releaseRef(release, this.today),
                    templateKey: step.key(),
                    title: step.title(),
                    phase: step.phase(),
                    deadline: deadline.toString(),
                    status,
                    overdue: reading.overdue,
                    gate: reading.gate === null ? null : PlanViews.gate(reading.gate, this.today),
                    video: this.videoOf(release, step),
                };
                return [
                    {
                        view,
                        deadline,
                        release: this.rankOf(release),
                        kind: STEP_SECOND,
                        rank: step.offsetDays(),
                        position: step.position(),
                        id: step.id(),
                    },
                ];
            }),
        );
    }

    videosToday(): number {
        return this.releases.publishing().videosToday();
    }

    private videoOf(release: Release, step: PlanStep): Omit<StepVideoView, 'inReleaseWeekOf'> | null {
        const video = this.releases.publishing().video(release, step);
        return video === null
            ? null
            : { kind: video.kind, song: video.song, clips: video.clips, stockLeft: video.stockLeft, clipNote: video.clipNote };
    }

    private postEntries(): AgendaEntry[] {
        const publishing = this.releases.publishing();
        return publishing.agendaPosts(AgendaWindow.nextWeekEnd(this.today)).map((planned, rank) => ({
            view: { kind: 'post', post: publishing.post(planned) },
            deadline: planned.day,
            release: AFTER_EVERY_RELEASE,
            kind: POST_LAST,
            rank,
            position: 0,
            id: planned.key.toString(),
        }));
    }

    private stageEntries(): AgendaEntry[] {
        return this.index.songs().flatMap((song) =>
            this.index.neededBy(song.id(), this.today).flatMap((need): AgendaEntry[] => {
                const stage = song.stage(need.stage);
                if (stage === null || stage.isClosed()) {
                    return [];
                }
                const view: AgendaItemView = {
                    kind: 'stage',
                    id: stage.id(),
                    song: { id: song.id(), title: song.title() },
                    stage: need.stage,
                    stageStatus: stage.status(),
                    release: releaseRef(need.release, this.today),
                    deadline: need.day.toString(),
                    overdue: NeededBy.isOverdue(need, song, this.today),
                };
                return [
                    {
                        view,
                        deadline: need.day,
                        release: this.rankOf(need.release),
                        kind: STAGE_FIRST,
                        rank: trackPosition(need.release, song),
                        position: GATED_STAGES.indexOf(need.stage),
                        id: stage.id(),
                    },
                ];
            }),
        );
    }
}

function trackPosition(release: Release, song: Song): number {
    return release.tracks().find((track) => track.songId === song.id())?.position ?? 0;
}
