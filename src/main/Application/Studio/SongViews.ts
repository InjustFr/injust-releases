import type { NeededByView, SongDetailView, SongSummaryView, StageView } from '../../../contract/views';
import type { Release } from '../../Domain/Catalog/Release';
import { Gates } from '../../Domain/Planning/Gate';
import { NeededBy, type NeededByDay } from '../../Domain/Planning/NeededBy';
import type { Day } from '../../Domain/Shared/Day';
import type { Song } from '../../Domain/Studio/Song';
import { SongStates } from '../../Domain/Studio/SongState';
import type { Stage } from '../../Domain/Studio/Stage';
import { releaseRef } from '../Catalog/ReleaseRef';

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

const stageView = (song: Song, stage: Stage, neededBy: readonly NeededByDay[], today: Day): StageView => ({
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
    files: [],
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
                current === null ? null : { id: current.id(), key: current.key(), title: current.title(), status: current.status() },
            durationSeconds: song.traits().durationSeconds,
            releases: releases.map((release) => releaseRef(release, today)),
            neededBy: open === null ? null : neededByView(open, song, today),
            hasFinalMaster: song.finalMasterLinkId() !== null,
            createdAt: song.createdAt().toString(),
        };
    },

    detail(song: Song, releases: readonly Release[], today: Day, neededBy: readonly NeededByDay[]): SongDetailView {
        const traits = song.traits();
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
            stages: song.stages().map((stage) => stageView(song, stage, neededBy, today)),
            masters: [],
            files: [],
            finalMasterId: song.finalMasterLinkId(),
        };
    },
};
