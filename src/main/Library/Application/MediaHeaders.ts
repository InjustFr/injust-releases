import type { AudioHeader, ImageHeader } from '../Domain/MediaHeader';

export interface MediaHeaders {
    image(path: string): Promise<ImageHeader | null>;
    audio(path: string): Promise<AudioHeader | null>;
}
