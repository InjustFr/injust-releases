import type { RequestOf } from '../../../../contract/channels';
import type { DayString, PostChangeView, PostView, VideoProgress, WorkStatus } from '../../../../contract/views';

type UndoChannel =
    | 'restore-post-days'
    | 'edit-post'
    | 'delete-post'
    | 'add-post'
    | 'start-promotion'
    | 'stop-promotion'
    | 'set-step-status'
    | 'set-video-progress'
    | 'swap-posts';

export type UndoCommand = { [C in UndoChannel]: { channel: C; request: RequestOf<C> } }[UndoChannel];

export function undoPostChange(before: PostView): UndoCommand {
    return {
        channel: 'edit-post',
        request: {
            key: before.key,
            songId: before.song?.id ?? null,
            kind: before.kind,
            title: before.title,
            notes: before.notes,
            day: before.day,
            status: before.status,
            progress: before.progress,
            seriesId: before.series?.id ?? null,
        },
    };
}

export function undoSwap(first: string, second: string): UndoCommand {
    return { channel: 'swap-posts', request: { first, second } };
}

export function undoMove(change: Pick<PostChangeView, 'days' | 'series'>): UndoCommand {
    return { channel: 'restore-post-days', request: { days: change.days, remove: null, series: change.series } };
}

export function undoAdd({ key, left, days }: Pick<PostChangeView, 'key' | 'left' | 'days'>): UndoCommand | null {
    return key === null || left === null ? null : { channel: 'restore-post-days', request: { days, remove: { key, left }, series: null } };
}

export function undoDelete(deleted: PostView, change: Pick<PostChangeView, 'days'>): UndoCommand {
    return {
        channel: 'add-post',
        request: {
            day: deleted.day,
            songId: deleted.song?.id ?? null,
            kind: deleted.kind,
            title: deleted.title,
            notes: deleted.notes,
            status: deleted.status,
            seriesId: deleted.series?.id ?? null,
            ...(deleted.clips.length > 0 ? { clipIds: deleted.clips.map((clip) => clip.linkId) } : {}),
            days: change.days,
        },
    };
}

export function undoStop(songId: string, on: DayString): UndoCommand {
    return { channel: 'start-promotion', request: { songId, on } };
}

export function undoStart(songId: string, on: DayString): UndoCommand {
    return { channel: 'stop-promotion', request: { songId, on } };
}

export function undoStepTick(stepId: string, previous: WorkStatus): UndoCommand {
    return { channel: 'set-step-status', request: { stepId, status: previous } };
}

export function undoProgress(keys: readonly string[], previous: VideoProgress): UndoCommand {
    return { channel: 'set-video-progress', request: { keys: [...keys], progress: previous } };
}
