export type VideoFormat = 'mp4' | 'mov' | 'other';
export type VideoOrientation = 'vertical' | 'horizontal' | 'square';

export interface VideoHeader {
    readonly format: VideoFormat;
    readonly seconds: number | null;
    readonly width: number | null;
    readonly height: number | null;
    readonly orientation: VideoOrientation | null;
}

export const UNREADABLE_VIDEO: VideoHeader = { format: 'other', seconds: null, width: null, height: null, orientation: null };

export interface VideoHeaders {
    video(path: string): Promise<VideoHeader>;
}
