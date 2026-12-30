import type { FileLinkView } from '../../../../contract/views';

export const MEDIA_ORIGIN = 'injust-media://link/';

export type MediaCandidate = Pick<FileLinkView, 'id' | 'missing' | 'playable' | 'previewable'>;

export function mediaUrl(file: MediaCandidate): string | null {
    if (file.missing || (!file.playable && !file.previewable)) {
        return null;
    }
    return `${MEDIA_ORIGIN}${encodeURIComponent(file.id)}`;
}

export function linkUrl(linkId: string): string {
    return `${MEDIA_ORIGIN}${encodeURIComponent(linkId)}`;
}
