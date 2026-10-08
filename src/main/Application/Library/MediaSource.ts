export interface MediaFile {
    readonly size: number;
    open(start: number, end: number): ReadableStream<Uint8Array>;
}

export interface MediaSource {
    describe(path: string): Promise<MediaFile | null>;
}
