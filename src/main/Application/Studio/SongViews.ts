import type { ReleaseRefView, SongDetailView, SongSummaryView, StageView } from '../../../contract/views';
import type { Day } from '../../Domain/Shared/Day';
import type { Song } from '../../Domain/Studio/Song';
import { SongStates } from '../../Domain/Studio/SongState';
import type { Stage } from '../../Domain/Studio/Stage';
import { isOut, type ReleaseOfSong } from './SongReleases';

const releaseRef = (release: ReleaseOfSong, today: Day): ReleaseRefView => ({
    id: release.id,
    title: release.title,
    type: release.type,
    tone: release.tone,
    releaseOn: release.releaseOn?.toString() ?? null,
    out: isOut(release, today),
});

const stageView = (song: Song, stage: Stage): StageView => ({
    id: stage.id(),
    key: stage.key(),
    title: stage.title(),
    position: stage.position(),
    status: stage.status(),
    notes: stage.notes(),
    startedAt: stage.startedAt()?.toString() ?? null,
    completedAt: stage.completedAt()?.toString() ?? null,
    locked: song.lockOf(stage),
    neededBy: null,
    files: [],
});

export const SongViews = {
    summary(song: Song, releases: readonly ReleaseOfSong[], today: Day): SongSummaryView {
        const current = song.currentStage();
        return {
            id: song.id(),
            title: song.title(),
            state: SongStates.of(song),
            released: releases.some((release) => isOut(release, today)),
            progress: song.progress(),
            currentStage:
                current === null ? null : { id: current.id(), key: current.key(), title: current.title(), status: current.status() },
            durationSeconds: song.traits().durationSeconds,
            releases: releases.map((release) => releaseRef(release, today)),
            neededBy: null,
            hasFinalMaster: song.finalMasterLinkId() !== null,
            createdAt: song.createdAt().toString(),
        };
    },

    detail(song: Song, releases: readonly ReleaseOfSong[], today: Day): SongDetailView {
        const traits = song.traits();
        return {
            ...SongViews.summary(song, releases, today),
            today: today.toString(),
            bpm: traits.bpm,
            key: traits.key?.toString() ?? null,
            tuning: traits.tuning,
            isrc: song.isrc()?.toString() ?? null,
            notes: song.notes(),
            shelvedAt: song.shelvedAt()?.toString() ?? null,
            updatedAt: song.updatedAt().toString(),
            stages: song.stages().map((stage) => stageView(song, stage)),
            masters: [],
            files: [],
            finalMasterId: song.finalMasterLinkId(),
        };
    },
};
