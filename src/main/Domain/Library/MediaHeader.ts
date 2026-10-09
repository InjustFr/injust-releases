export const ImageFormat = { Jpeg: 'jpeg', Png: 'png', Webp: 'webp', Gif: 'gif', Other: 'other' } as const;
export type ImageFormat = (typeof ImageFormat)[keyof typeof ImageFormat];

export const ImageColour = { Rgb: 'rgb', Cmyk: 'cmyk', Grey: 'grey', Indexed: 'indexed', Unknown: 'unknown' } as const;
export type ImageColour = (typeof ImageColour)[keyof typeof ImageColour];

export const AudioFormat = { Wav: 'wav', Aiff: 'aiff', Flac: 'flac', Mp3: 'mp3', M4a: 'm4a', Other: 'other' } as const;
export type AudioFormat = (typeof AudioFormat)[keyof typeof AudioFormat];

export interface ImageHeader {
    readonly format: ImageFormat;
    readonly width: number | null;
    readonly height: number | null;
    readonly colour: ImageColour;
}

export interface AudioHeader {
    readonly format: AudioFormat;
    readonly sampleRate: number | null;
    readonly bitDepth: number | null;
    readonly channels: number | null;
    readonly seconds: number | null;
}

export const UnknownHeaders = {
    image(): ImageHeader {
        return { format: ImageFormat.Other, width: null, height: null, colour: ImageColour.Unknown };
    },

    audio(): AudioHeader {
        return { format: AudioFormat.Other, sampleRate: null, bitDepth: null, channels: null, seconds: null };
    },
};
