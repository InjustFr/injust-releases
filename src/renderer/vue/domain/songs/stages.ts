import type { DayString, FileLinkView, NeededByView, SongDetailView, StageLock, StageView } from '../../../../contract/views';
import { daysBetween, localToday } from '../dates/days';

export const MASTERING = 'mastering';
export const MIXING = 'mixing';

export interface Needed {
    day: DayString;
    release: string;
    late: number | null;
}

export function neededOf(neededBy: NeededByView | null, today: DayString): Needed | null {
    if (neededBy === null) {
        return null;
    }
    return {
        day: neededBy.day,
        release: neededBy.release.title,
        late: neededBy.overdue ? Math.max(1, daysBetween(neededBy.day, today)) : null,
    };
}

export type MasterSummary =
    | { kind: 'none' }
    | { kind: 'noFinal'; count: number; suggested: FileLinkView | null }
    | { kind: 'final'; master: FileLinkView }
    | { kind: 'finalMissing'; master: FileLinkView };

export function suggestedFinal(masters: readonly FileLinkView[]): FileLinkView | null {
    return masters.reduce<FileLinkView | null>((best, master) => {
        if (master.version === null) {
            return best;
        }
        if (best?.version == null || master.version > best.version) {
            return master;
        }
        return best;
    }, null);
}

export function masterSummary(masters: readonly FileLinkView[], finalMasterId: string | null): MasterSummary {
    const final = masters.find((master) => master.id === finalMasterId);
    if (final !== undefined) {
        return final.missing ? { kind: 'finalMissing', master: final } : { kind: 'final', master: final };
    }
    if (masters.length === 0) {
        return { kind: 'none' };
    }
    return { kind: 'noFinal', count: masters.length, suggested: suggestedFinal(masters) };
}

export type StageMeta =
    | { kind: 'done'; day: DayString | null }
    | { kind: 'now'; needed: Needed | null }
    | { kind: 'skipped' }
    | { kind: 'locked'; lock: StageLock }
    | { kind: 'needed'; needed: Needed }
    | { kind: 'none' };

export function stageMeta(stage: StageView, currentId: string | null, today: DayString): StageMeta {
    const needed = neededOf(stage.neededBy, today);
    if (stage.status === 'done') {
        return { kind: 'done', day: stage.completedAt === null ? null : localToday(new Date(stage.completedAt)) };
    }
    if (stage.status === 'skipped') {
        return { kind: 'skipped' };
    }
    if (stage.locked !== null) {
        return { kind: 'locked', lock: stage.locked };
    }
    if (stage.id === currentId) {
        return { kind: 'now', needed };
    }
    return needed === null ? { kind: 'none' } : { kind: 'needed', needed };
}

export type SongStatus =
    | { kind: 'shelved' }
    | { kind: 'finished'; version: number | null }
    | { kind: 'stage'; key: string | null; title: string | null; position: number; total: number; progress: number; needed: Needed | null }
    | { kind: 'empty' };

export function songStatus(
    song: Pick<SongDetailView, 'state' | 'currentStage' | 'stageCount' | 'progress' | 'neededBy' | 'masters' | 'finalMasterId' | 'today'>,
): SongStatus {
    if (song.state === 'shelved') {
        return { kind: 'shelved' };
    }
    if (song.state === 'finished') {
        const final = song.masters.find((master) => master.id === song.finalMasterId);
        return { kind: 'finished', version: final === undefined ? null : (final.version ?? null) };
    }
    const current = song.currentStage;
    if (current === null) {
        return { kind: 'empty' };
    }
    return {
        kind: 'stage',
        key: current.key,
        title: current.title,
        position: current.position + 1,
        total: song.stageCount,
        progress: song.progress,
        needed: neededOf(song.neededBy, song.today),
    };
}

export function stageStatusAfterSpace(stage: Pick<StageView, 'status'>): 'done' | 'todo' {
    return stage.status === 'done' ? 'todo' : 'done';
}

export function stageStatusAfterSkip(stage: Pick<StageView, 'status'>): 'skipped' | 'todo' {
    return stage.status === 'skipped' || stage.status === 'done' ? 'todo' : 'skipped';
}
