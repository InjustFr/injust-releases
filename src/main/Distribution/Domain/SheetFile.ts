import type { AudioHeader, ImageHeader } from '../../Library/Domain/MediaHeader';

export interface SheetFile {
    readonly name: string;
    readonly present: boolean;
}

export interface SheetImage extends SheetFile {
    readonly header: ImageHeader | null;
}

export interface SheetAudio extends SheetFile {
    readonly header: AudioHeader | null;
}
