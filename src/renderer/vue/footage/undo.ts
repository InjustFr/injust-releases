import type { RequestOf } from '../../../contract/channels';
import type { ClipImportReportView, ClipView } from '../../../contract/views';

type FootageUndoChannel = 'tag-clip' | 'pick-clip' | 'unpick-clip' | 'set-post-clips' | 'mark-clip-used' | 'undo-clip-import';

export type FootageUndo = { [C in FootageUndoChannel]: { channel: C; request: RequestOf<C> } }[FootageUndoChannel];

export function undoTag(before: Pick<ClipView, 'link' | 'song' | 'kind'>): FootageUndo {
    return { channel: 'tag-clip', request: { linkId: before.link.id, songId: before.song?.id ?? null, kind: before.kind } };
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

export function undoMarkUsed(before: Pick<ClipView, 'link' | 'usedOn' | 'usedByHand'>): FootageUndo {
    return { channel: 'mark-clip-used', request: { linkId: before.link.id, on: before.usedByHand ? before.usedOn : null } };
}

export function undoImport(report: Pick<ClipImportReportView, 'linkIds'>): FootageUndo | null {
    return report.linkIds.length === 0 ? null : { channel: 'undo-clip-import', request: { linkIds: [...report.linkIds] } };
}
