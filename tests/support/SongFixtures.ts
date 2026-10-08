import { newId, type Id } from '../../src/main/Domain/Shared/Id';
import { Instant } from '../../src/main/Domain/Shared/Instant';
import type { WorkStatus } from '../../src/main/Domain/Shared/WorkStatus';
import { DefaultStageTemplate } from '../../src/main/Domain/Studio/DefaultStageTemplate';
import { Song } from '../../src/main/Domain/Studio/Song';
import type { Stage } from '../../src/main/Domain/Studio/Stage';
import type { StageKey } from '../../src/main/Domain/Studio/StageKey';

export const NOW = Instant.of('2026-10-08T07:00:00Z');
export const LATER = Instant.of('2026-10-09T07:00:00Z');

export function newSong(title = 'She Needs Help'): Song {
    return Song.create(newId<'Song'>(), title, DefaultStageTemplate, NOW);
}

export function stageOf(song: Song, key: StageKey): Stage {
    const stage = song.stage(key);
    if (stage === null) {
        throw new Error(`No ${key} stage`);
    }
    return stage;
}

export function idOfStage(song: Song, key: StageKey): Id<'Stage'> {
    return stageOf(song, key).id();
}

export function setStage(song: Song, key: StageKey, status: WorkStatus, now = NOW): void {
    song.setStageStatus(idOfStage(song, key), status, now);
}

export function statuses(song: Song): Record<string, WorkStatus> {
    return Object.fromEntries(song.stages().map((stage) => [stage.key() ?? stage.title() ?? '', stage.status()]));
}
