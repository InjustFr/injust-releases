import type { RequestOf } from '../../../../contract/channels';
import type { ClipImportReportView, ClipView } from '../../../../contract/views';

type FootageUndoChannel = 'tag-clips' | 'pick-clip' | 'unpick-clip' | 'set-post-clips' | 'mark-clips-used' | 'undo-clip-import';

export type FootageUndo = { [C in FootageUndoChannel]: { channel: C; request: RequestOf<C> } }[FootageUndoChannel];

export function undoTag(before: readonly Pick<ClipView, 'link' | 'song' | 'kind'>[]): FootageUndo {
    return {
        channel: 'tag-clips',
        request: { clips: before.map((clip) => ({ linkId: clip.link.id, songId: clip.song?.id ?? null, kind: clip.kind })) },
    };
}

export function undoPick(before: Pick<ClipView, 'link' | 'pickedFor'>): FootageUndo {
    const key = before.pickedFor?.key ?? null;
    return key === null
        ? { channel: 'unpick-clip', request: { linkId: before.link.id } }
        : { channel: 'pick-clip', request: { linkId: before.link.id, postKey: key } };
}

export function undoUnpick(before: Pick<ClipView, 'link' | 'pickedFor'>): FootageUndo | null {
    const key = before.pickedFor?.key ?? null;
    return key === null ? null : { channel: 'pick-clip', request: { linkId: before.link.id, postKey: key } };
}

export function undoSetPostClips(postKey: string, previous: readonly string[]): FootageUndo {
    return { channel: 'set-post-clips', request: { postKey, linkIds: [...previous] } };
}

export function undoMarkUsed(before: readonly Pick<ClipView, 'link' | 'usedOn' | 'usedByHand'>[]): FootageUndo {
    return {
        channel: 'mark-clips-used',
        request: { clips: before.map((clip) => ({ linkId: clip.link.id, on: clip.usedByHand ? clip.usedOn : null })) },
    };
}

export function undoImport(report: Pick<ClipImportReportView, 'linkIds'>): FootageUndo | null {
    return report.linkIds.length === 0 ? null : { channel: 'undo-clip-import', request: { linkIds: [...report.linkIds] } };
}
