import type {
    ClipCountView,
    FileLinkView,
    NeededByView,
    PostView,
    PromotedSongView,
    SongDetailView,
    SongResultsView,
    SongSummaryView,
    StageView,
} from '../../../contract/views';
import type { Release } from '../../Catalog/Domain/Release';
import type { FileLink } from '../../Library/Domain/FileLink';
import { LinkTargetType } from '../../Library/Domain/LinkTarget';
import { Gates } from '../../Planning/Domain/Gate';
import { NeededBy, type NeededByDay } from '../../Planning/Domain/NeededBy';
import type { Day } from '../../Shared/Domain/Day';
import type { Song } from '../../Studio/Domain/Song';
import { SongStates } from '../../Studio/Domain/SongState';
import type { Stage } from '../../Studio/Domain/Stage';
import { releaseRef } from '../../Catalog/Application/ReleaseRef';
import { FileLinkViews } from '../../Library/Application/FileLinkViews';
import type { LinkReadings } from '../../Library/Application/LinkReader';
import type { SongReleaseInfoView } from './SongReleaseInfoViews';

export interface SongPromotionViews {
    readonly promotion: PromotedSongView;
    readonly posts: PostView[];
    readonly results?: SongResultsView | null;
    readonly footage: ClipCountView | null;
}

export interface SongFiles {
    readonly links: readonly FileLink[];
    readonly readings: LinkReadings;
    readonly home: string;
}

const NOTES_START_MAX = 200;

function notesStart(notes: string | null): string | null {
    return notes === null ? null : Array.from(notes.replace(/\s+/g, ' ').trim()).slice(0, NOTES_START_MAX).join('');
}

const NO_FILES: SongFiles = { links: [], readings: new Map(), home: '/' };

const linksOn = (files: SongFiles, type: LinkTargetType, id: string): FileLink[] =>
    files.links.filter((link) => link.target().type === type && link.target().id === id);

const neededByView = (entry: NeededByDay, song: Song, today: Day): NeededByView => ({
    stage: entry.stage,
    day: entry.day.toString(),
    release: releaseRef(entry.release, today),
    overdue: NeededBy.isOverdue(entry, song, today),
});

function stageNeededBy(song: Song, stage: Stage, neededBy: readonly NeededByDay[], today: Day): NeededByView | null {
    const key = stage.key();
    if (key === null || !Gates.isGatedStage(key)) {
        return null;
    }
    const entry = neededBy.find((candidate) => candidate.stage === key);
    return entry === undefined ? null : neededByView(entry, song, today);
}

const stageView = (song: Song, stage: Stage, neededBy: readonly NeededByDay[], today: Day, files: FileLinkView[]): StageView => ({
    id: stage.id(),
    key: stage.key(),
    title: stage.title(),
    position: stage.position(),
    status: stage.status(),
    notes: stage.notes(),
    startedAt: stage.startedAt()?.toString() ?? null,
    completedAt: stage.completedAt()?.toString() ?? null,
    locked: song.lockOf(stage),
    neededBy: stageNeededBy(song, stage, neededBy, today),
    files,
});

export const SongViews = {
    summary(song: Song, releases: readonly Release[], today: Day, neededBy: readonly NeededByDay[]): SongSummaryView {
        const current = song.currentStage();
        const open = NeededBy.firstOpen(neededBy, song);
        return {
            id: song.id(),
            title: song.title(),
            state: SongStates.of(song),
            released: releases.some((release) => release.isOut(today)),
            progress: song.progress(),
            currentStage:
                current === null
                    ? null
                    : {
                          id: current.id(),
                          key: current.key(),
                          title: current.title(),
                          status: current.status(),
                          position: current.position(),
                      },
            stageCount: song.stages().length,
            durationSeconds: song.traits().durationSeconds,
            releases: releases.map((release) => releaseRef(release, today)),
            neededBy: open === null ? null : neededByView(open, song, today),
            hasFinalMaster: song.finalMasterLinkId() !== null,
            take: song.take(),
            closeness: song.closeness(),
            notesStart: notesStart(song.notes()),
            createdAt: song.createdAt().toString(),
        };
    },

    detail(
        song: Song,
        releases: readonly Release[],
        today: Day,
        neededBy: readonly NeededByDay[],
        promotion: SongPromotionViews,
        releaseInfo: SongReleaseInfoView,
        files: SongFiles = NO_FILES,
    ): SongDetailView {
        const traits = song.traits();
        const finalId = song.finalMasterLinkId();
        const own = linksOn(files, LinkTargetType.Song, song.id());
        return {
            ...SongViews.summary(song, releases, today, neededBy),
            today: today.toString(),
            bpm: traits.bpm,
            key: traits.key?.toString() ?? null,
            tuning: traits.tuning,
            isrc: song.isrc()?.toString() ?? null,
            notes: song.notes(),
            shelvedAt: song.shelvedAt()?.toString() ?? null,
            updatedAt: song.updatedAt().toString(),
            stages: song
                .stages()
                .map((stage) =>
                    stageView(
                        song,
                        stage,
                        neededBy,
                        today,
                        FileLinkViews.list(linksOn(files, LinkTargetType.Stage, stage.id()), files.readings, files.home),
                    ),
                ),
            masters: FileLinkViews.masters(
                own.filter((link) => FileLinkViews.isMaster(link)),
                files.readings,
                files.home,
                finalId,
            ),
            files: FileLinkViews.list(
                own.filter((link) => !FileLinkViews.isMaster(link)),
                files.readings,
                files.home,
            ),
            finalMasterId: finalId,
            promotion: promotion.promotion,
            posts: promotion.posts,
            results: promotion.results ?? null,
            ...releaseInfo,
            footage: promotion.footage,
        };
    },
};
