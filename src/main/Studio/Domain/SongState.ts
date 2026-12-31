import { WorkStatus } from '../../Shared/Domain/WorkStatus';
import type { Song } from './Song';
import { StageKey } from './StageKey';

export const SongState = {
    Idea: 'idea',
    InProgress: 'in_progress',
    Finished: 'finished',
    Shelved: 'shelved',
} as const;
export type SongState = (typeof SongState)[keyof typeof SongState];

export const SongStates = {
    of(song: Song): SongState {
        if (song.isShelved()) {
            return SongState.Shelved;
        }
        const stages = song.stages();
        if (stages.length > 0 && stages.every((stage) => stage.isClosed())) {
            return SongState.Finished;
        }
        const worked = stages.some(
            (stage) => !stage.is(StageKey.Ideation) && (stage.status() === WorkStatus.InProgress || stage.status() === WorkStatus.Done),
        );
        return worked ? SongState.InProgress : SongState.Idea;
    },
};
