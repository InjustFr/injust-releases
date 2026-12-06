import type { RequestOf } from '../../../contract/channels';
import type { DayString, PostView, VideoProgress, WorkStatus } from '../../../contract/views';

type UndoChannel =
    | 'reset-post'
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
    if (before.origin !== 'added' && before.step === null && !before.recorded) {
        return { channel: 'reset-post', request: { key: before.key } };
    }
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

export function undoAdd(addedKey: string): UndoCommand {
    return { channel: 'delete-post', request: { key: addedKey } };
}

export function undoDelete(deleted: PostView): UndoCommand {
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

export function addedKey(before: readonly PostView[], after: readonly PostView[]): string | null {
    const known = new Set(before.map((post) => post.key));
    return after.find((post) => post.origin === 'added' && !known.has(post.key))?.key ?? null;
}
